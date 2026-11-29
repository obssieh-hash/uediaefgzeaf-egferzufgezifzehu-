#!/usr/bin/env python3
"""Émulation du portail captif / authentification pare-feu du FortiGate.
POST /login (user, password) :
  source 40.0.0.0/22            -> LDAPS, groupe GRP_ETU   -> set nft auth_etu
  source 30.0.0.0/24, 10.0.50/24-> RADIUS (LDAP+TOTP), Fortinet-Group-Name=GRP_ENS -> auth_ens
  source 35.0.0.0/24            -> LDAPS, groupe GRP_ADM   -> auth_adm
POST /deauth (user) depuis 20.0.0.5 -> équivalent "diagnose firewall auth clear"
Chaque événement est envoyé au SIEM au format FortiGate (type=event subtype=user)."""
import http.server, socketserver, ipaddress, subprocess, os, time, socket, urllib.parse, json
RUN = os.environ["RUN"]; PKI = os.environ["PKI"]
AUTHMAP = f"{RUN}/authmap.json"
SIEM = ("20.0.0.7", 514)
TIMEOUT = os.environ.get("AUTH_TIMEOUT", "240m")
NETS = {"etu": ipaddress.ip_network("40.0.0.0/22"), "ens": ipaddress.ip_network("30.0.0.0/24"),
        "ens2": ipaddress.ip_network("10.0.50.0/24"), "adm": ipaddress.ip_network("35.0.0.0/24")}

def syslog(msg):
    t = time.localtime()
    line = (f'<189>date={time.strftime("%Y-%m-%d", t)} time={time.strftime("%H:%M:%S", t)} '
            f'devname="FG-CAMPUS-A" devid="FGVMEVLAB000001" vd="root" {msg}')
    socket.socket(socket.AF_INET, socket.SOCK_DGRAM).sendto(line.encode(), SIEM)

def amap():
    try: return json.load(open(AUTHMAP))
    except Exception: return {}

def ldap_groupe(user, pwd, groupe):
    dn = f"uid={user},ou=personnes,dc=hodan,dc=edu"
    env = dict(os.environ, LDAPTLS_CACERT=f"{PKI}/certs/ca-hodan.crt")
    r = subprocess.run(["ldapsearch", "-LLL", "-H", "ldaps://20.0.0.5", "-D", dn, "-w", pwd,
                        "-b", dn, "-s", "base", "memberOf"], capture_output=True, text=True, env=env)
    return r.returncode == 0 and f"cn={groupe},ou=groupes,dc=hodan,dc=edu".lower() in r.stdout.lower()

def radius(user, pwd):
    r = subprocess.run(["radclient", "-x", "-t", "3", "-r", "1", "20.0.0.5:1812", "auth", "ChangeMe-RadiusSecret!"],
                       input=f'User-Name="{user}",User-Password="{pwd}"\n', capture_output=True, text=True)
    return "Access-Accept" in r.stdout and "GRP_ENS" in r.stdout

def nft(cmd):
    subprocess.run(["nft"] + cmd.split(), check=False)

class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def rep(self, code, txt):
        b = (txt + "\n").encode(); self.send_response(code)
        self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        self.rep(200, "Portail captif Universite Hodan - POST /login user=&password=")
    def do_POST(self):
        n = int(self.headers.get("Content-Length", 0))
        f = {k: v[0] for k, v in urllib.parse.parse_qs(self.rfile.read(n).decode()).items()}
        src = self.client_address[0]; ip = ipaddress.ip_address(src)
        user = f.get("user", "").lower()
        if self.path == "/deauth":
            if src != "20.0.0.5": return self.rep(403, "refuse")
            m = amap(); ips = [i for i, u in m.items() if u == user]
            for i in ips:
                for s in ("auth_etu", "auth_ens", "auth_adm"):
                    nft(f"delete element inet fg {s} {{ {i} }}")
                subprocess.run(["conntrack", "-D", "-s", i], capture_output=True)
                m.pop(i, None)
                syslog(f'logid="0102043040" type="event" subtype="user" level="notice" logdesc="Authentication logout" '
                       f'srcip={i} user="{user}" action="auth-logout" status="logout" reason="exclusion-annuaire"')
            json.dump(m, open(AUTHMAP, "w"))
            return self.rep(200, f"deauth {user} {ips}")
        pwd = f.get("password", "")
        if ip in NETS["etu"]:
            ok, grp, s = ldap_groupe(user, pwd, "GRP_ETU"), "GRP_ETU", "auth_etu"
        elif ip in NETS["ens"] or ip in NETS["ens2"]:
            ok, grp, s = radius(user, pwd), "GRP_ENS", "auth_ens"
        elif ip in NETS["adm"]:
            ok, grp, s = ldap_groupe(user, pwd, "GRP_ADM"), "GRP_ADM", "auth_adm"
        else:
            return self.rep(403, "pas de portail sur ce reseau")
        if ok:
            nft(f"add element inet fg {s} {{ {src} timeout {TIMEOUT} }}")
            m = amap(); m[src] = user; json.dump(m, open(AUTHMAP, "w"))
            syslog(f'logid="0102043039" type="event" subtype="user" level="notice" logdesc="Authentication logon" '
                   f'srcip={src} user="{user}" group="{grp}" action="auth-logon" status="success"')
            return self.rep(200, f"AUTH OK {user} ({grp})")
        syslog(f'logid="0102043008" type="event" subtype="user" level="warning" logdesc="Authentication failed" '
               f'srcip={src} user="{user}" group="{grp}" action="authentication" status="failure"')
        return self.rep(401, f"AUTH ECHEC {user}")

class T(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True; allow_reuse_address = True
T(("0.0.0.0", 1000), H).serve_forever()
