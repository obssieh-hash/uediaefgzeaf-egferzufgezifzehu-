#!/usr/bin/env python3
"""
SRV-SIEM — moteur d'alertes Université Hodan (lit les journaux FortiGate
reçus par rsyslog et lève les alertes demandées).

  A1 COMPTE_ENS_DEPUIS_VLAN_ETU   compte enseignant vu depuis 40.0.0.0/22
  A2 PARTAGE_COMPTE_ENS           même compte enseignant sur 2 sites en < 10 min
  A3 BALAYAGE_ETUDIANT            > 50 refus depuis un même poste étudiant en 5 min
  A4 SCOL_HORS_HORAIRES           accès accepté à SRV-SCOL hors horaires
  A5 EXAMEN_ACTIF_APRES_FIN       mode examen encore actif 30 min après la fin planifiée
  A6 ADMIN_HORS_HORAIRES          connexion administrateur FortiGate hors horaires
  A7 ECHECS_VPN_REPETES           >= 5 échecs IPsec/VPN en 5 min
  A8 VOLUME_SORTANT_ANORMAL       > SEUIL octets envoyés vers Internet par un poste en 10 min

Usage : siem_alertes.py [--follow] [--conf /etc/hodan/siem.json] fichier.log [...]
"""
import argparse, collections, datetime as dt, ipaddress, json, os, re, sys, time

CONF = {
    "enseignants_fichier": "/etc/hodan/enseignants.txt",   # 1 uid par ligne (cron ldapsearch)
    "enseignants": ["prof1"],
    "examens_fichier": "/etc/hodan/examens.csv",            # date;debut;fin  (calendrier officiel)
    "heures_ouvrees": [7, 19],                              # [début, fin[
    "jours_fermes": [4],                                    # 4 = vendredi (lundi=0)
    "seuil_refus": 50, "fenetre_refus": 300,
    "fenetre_partage": 600,
    "seuil_vpn": 5, "fenetre_vpn": 300,
    "seuil_octets": 500_000_000, "fenetre_octets": 600,
    "sortie_alertes": "/var/log/hodan/alertes.log",
}
NET_ETU = ipaddress.ip_network("40.0.0.0/22")
SITE2 = ipaddress.ip_network("10.0.50.0/23")
SITE1 = [ipaddress.ip_network(n) for n in
         ("10.0.0.0/24", "20.0.0.0/24", "30.0.0.0/24", "35.0.0.0/24", "40.0.0.0/22",
          "45.0.0.0/24", "48.0.0.0/24", "60.0.0.0/24")]
SRV_SCOL = "10.0.0.10"
KV = re.compile(r'(\w+)=("([^"]*)"|\S+)')


def parse(line):
    d = {}
    for k, raw, q in KV.findall(line):
        d[k] = q if raw.startswith('"') else raw
    return d


def site(ip):
    try:
        a = ipaddress.ip_address(ip)
    except ValueError:
        return None
    if a in SITE2:
        return "CAMPUS2"
    if any(a in n for n in SITE1):
        return "CAMPUS1"
    return None


class Moteur:
    def __init__(self, conf):
        self.c = conf
        self.ens = set(conf["enseignants"])
        if os.path.exists(conf["enseignants_fichier"]):
            self.ens |= {l.strip() for l in open(conf["enseignants_fichier"]) if l.strip()}
        self.examens = []
        if os.path.exists(conf["examens_fichier"]):
            for l in open(conf["examens_fichier"]):
                if l.strip() and not l.startswith("#"):
                    j, h1, h2 = l.strip().split(";")
                    self.examens.append((dt.datetime.fromisoformat(f"{j} {h1}"),
                                         dt.datetime.fromisoformat(f"{j} {h2}")))
        self.refus = collections.defaultdict(collections.deque)
        self.vpn = collections.defaultdict(collections.deque)
        self.octets = collections.defaultdict(collections.deque)
        self.dernier_site = {}
        self.deja = {}
        self.nb = 0

    def alerte(self, code, cle, t, msg, anti_rebond=300):
        k = (code, cle)
        if k in self.deja and (t - self.deja[k]).total_seconds() < anti_rebond:
            return
        self.deja[k] = t
        self.nb += 1
        ligne = f"ALERTE {t:%Y-%m-%d %H:%M:%S} {code} {msg}"
        print(ligne, flush=True)
        try:
            os.makedirs(os.path.dirname(self.c["sortie_alertes"]), exist_ok=True)
            with open(self.c["sortie_alertes"], "a") as f:
                f.write(ligne + "\n")
        except OSError:
            pass

    def hors_horaires(self, t):
        h1, h2 = self.c["heures_ouvrees"]
        return t.weekday() in self.c["jours_fermes"] or not (h1 <= t.hour < h2)

    @staticmethod
    def fenetre(dq, t, w):
        dq.append(t)
        while dq and (t - dq[0]).total_seconds() > w:
            dq.popleft()
        return len(dq)

    def traiter(self, line):
        d = parse(line)
        if "logid" not in d:
            return
        try:
            t = dt.datetime.fromisoformat(f"{d['date']} {d['time']}")
        except (KeyError, ValueError):
            t = dt.datetime.now().replace(microsecond=0)
        user = d.get("user", "").lower()
        src = d.get("srcip", "")
        typ, sub, act = d.get("type"), d.get("subtype"), d.get("action", "")
        desc = d.get("logdesc", "").lower()

        # A1 / A2 : comptes enseignants
        if user in self.ens and src:
            if ipaddress.ip_address(src) in NET_ETU:
                self.alerte("A1_COMPTE_ENS_DEPUIS_VLAN_ETU", user, t,
                            f"user={user} srcip={src} : compte enseignant utilisé depuis le VLAN ETUDIANTS "
                            f"(action={act or d.get('status','')}, policy={d.get('policyname','-')})")
            auth_ok = (typ == "event" and sub == "user" and d.get("status") == "success") or \
                      (typ == "traffic" and act in ("accept", "close", "timeout", "server-rst", "client-rst"))
            s = site(src)
            if auth_ok and s:
                prev = self.dernier_site.get(user)
                if prev and prev[0] != s and (t - prev[1]).total_seconds() <= self.c["fenetre_partage"]:
                    self.alerte("A2_PARTAGE_COMPTE_ENS", user, t,
                                f"user={user} vu sur {prev[0]} ({prev[2]}) puis {s} ({src}) "
                                f"en {int((t - prev[1]).total_seconds())} s (< 10 min)")
                self.dernier_site[user] = (s, t, src)

        # A3 : balayage depuis un poste étudiant
        if typ == "traffic" and act == "deny" and src and ipaddress.ip_address(src) in NET_ETU:
            n = self.fenetre(self.refus[src], t, self.c["fenetre_refus"])
            if n > self.c["seuil_refus"]:
                self.alerte("A3_BALAYAGE_ETUDIANT", src, t,
                            f"srcip={src} : {n} refus en {self.c['fenetre_refus']//60} min (balayage)")

        # A4 : scolarité hors horaires
        if typ == "traffic" and d.get("dstip") == SRV_SCOL and act != "deny" and self.hors_horaires(t):
            self.alerte("A4_SCOL_HORS_HORAIRES", f"{src}-{user}", t,
                        f"accès SRV-SCOL hors horaires : user={user or '-'} srcip={src}")

        # A5 : mode examen actif après la fin planifiée (+30 min)
        if d.get("policyname") == "SALLES_MODE_EXAMEN_REFUS":
            en_cours = any(a <= t <= b for a, b in self.examens)
            fins = [b for a, b in self.examens if b.date() == t.date() and b <= t]
            if not en_cours and fins and (t - max(fins)).total_seconds() >= 1800:
                self.alerte("A5_EXAMEN_ACTIF_APRES_FIN", "examen", t,
                            f"la règle SALLES_MODE_EXAMEN_REFUS bloque encore à {t:%H:%M} "
                            f"(fin planifiée {max(fins):%H:%M}) srcip={src}", anti_rebond=1800)

        # A6 : admin hors horaires
        if typ == "event" and sub == "system" and "admin login" in desc and \
                d.get("status") == "success" and self.hors_horaires(t):
            self.alerte("A6_ADMIN_HORS_HORAIRES", user, t,
                        f"connexion administrateur user={user} ui={d.get('ui','-')} hors horaires")

        # A7 : échecs VPN
        if typ == "event" and sub == "vpn" and (d.get("status") in ("negotiate_error", "failure") or
                                               "error" in desc or "fail" in desc):
            peer = d.get("remip", "?")
            n = self.fenetre(self.vpn[peer], t, self.c["fenetre_vpn"])
            if n >= self.c["seuil_vpn"]:
                self.alerte("A7_ECHECS_VPN_REPETES", peer, t, f"{n} échecs VPN depuis {peer} en 5 min")

        # A8 : volume sortant
        if typ == "traffic" and d.get("dstintfrole") == "wan" and d.get("sentbyte"):
            dq = self.octets[src]
            dq.append((t, int(d["sentbyte"])))
            while dq and (t - dq[0][0]).total_seconds() > self.c["fenetre_octets"]:
                dq.popleft()
            tot = sum(b for _, b in dq)
            if tot > self.c["seuil_octets"]:
                self.alerte("A8_VOLUME_SORTANT_ANORMAL", src, t,
                            f"srcip={src} a envoyé {tot} octets vers Internet en 10 min")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("fichiers", nargs="+")
    ap.add_argument("--follow", action="store_true")
    ap.add_argument("--conf")
    a = ap.parse_args()
    conf = dict(CONF)
    if a.conf:
        conf.update(json.load(open(a.conf)))
    m = Moteur(conf)
    fh = [open(f, errors="replace") for f in a.fichiers]
    for f in fh:
        for l in f:
            m.traiter(l)
    while a.follow:
        vu = False
        for f in fh:
            l = f.readline()
            if l:
                m.traiter(l); vu = True
        if not vu:
            time.sleep(0.5)
    print(f"# {m.nb} alerte(s)", file=sys.stderr)


if __name__ == "__main__":
    main()
