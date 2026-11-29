#!/usr/bin/env python3
"""Convertit les journaux nftables (/dev/kmsg, préfixe FGT=<dev> p=<id>) et les
requêtes DNS bloquées (dnsmasq) en journaux au format FortiGate, envoyés au SIEM
(UDP 20.0.0.7:514) — équivalent de "config log syslogd" du FortiGate."""
import os, re, socket, time, json, select
RUN = os.environ["RUN"]
POL = {
 "local": ("local-in-deny", "deny"), "0": ("REFUS_IMPLICITE", "deny"),
 "101": ("ETU_vers_ETU_ISOLATION", "deny"), "102": ("ETU_vers_SCOL_REFUS", "deny"),
 "103": ("ETU_vers_MOODLE", "accept"), "104": ("ETU_vers_Internet", "accept"),
 "201": ("ENS_vers_SCOL_MFA", "accept"), "202": ("ENS_vers_MOODLE_MAIL", "accept"),
 "203": ("ENS_vers_Internet", "accept"), "301": ("ADM_vers_SCOL", "accept"),
 "302": ("ADM_vers_MOODLE_MAIL", "accept"), "303": ("ADM_vers_Internet", "accept"),
 "401": ("SALLES_vers_EXAM", "accept"), "402": ("SALLES_MODE_EXAMEN_REFUS", "deny"),
 "403": ("SALLES_vers_MOODLE_HORS_EXAMEN", "accept"), "404": ("SALLES_vers_Internet_HORS_EXAMEN", "accept"),
 "501": ("RECH_vers_CALCUL", "accept"), "502": ("RECH_vers_Internet", "accept"),
 "601": ("C2_vers_MOODLE", "accept"), "602": ("C2_vers_SCOL_ENS_MFA", "accept"),
 "603": ("C2_vers_SIEM_LDAP", "accept"), "701": ("DMZ_vers_LDAP", "accept"),
 "702": ("SERVEURS_vers_SIEM", "accept"), "703": ("SERVEURS_vers_Internet_MAJ", "accept"),
 "704": ("IT_vers_SERVEURS_ADMIN", "accept"), "801": ("Internet_vers_8443_REFUS", "deny"),
 "802": ("Internet_vers_SCOL_REFUS", "deny"), "803": ("Internet_vers_VIP_MOODLE", "accept"),
 "804": ("Internet_vers_VIP_MAIL", "accept"),
 "c2-1": ("C2_vers_SIEGE", "accept"), "c2-2": ("C2_SALLE_vers_SIEGE", "accept"),
 "c2-3": ("C2_vers_Internet", "accept"), "c2-4": ("SIEGE_IT_vers_C2_ADMIN", "accept"),
 "calc-1": ("HODAN_RECH_vers_NOEUD", "accept"),
}
SVC = {"443": "HTTPS", "8443": "HTTPS_8443", "80": "HTTP", "53": "DNS", "22": "SSH", "993": "IMAPS",
       "636": "LDAPS", "514": "SYSLOG_UDP", "1812": "RADIUS"}
sk = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
def send(dev, body):
    t = time.localtime()
    sk.sendto(f'<189>date={time.strftime("%Y-%m-%d",t)} time={time.strftime("%H:%M:%S",t)} '
              f'devname="{dev}" devid="FGVMEVLAB" vd="root" {body}'.encode(), ("20.0.0.7", 514))
def user_of(ip):
    try: return json.load(open(f"{RUN}/authmap.json")).get(ip, "")
    except Exception: return ""
kre = re.compile(r"FGT=(\S+) p=(\S+) (.*)")
def kv(s, k):
    m = re.search(rf"\b{k}=(\S*)", s); return m.group(1) if m else ""
kmsg = os.open("/dev/kmsg", os.O_RDONLY | os.O_NONBLOCK); os.lseek(kmsg, 0, os.SEEK_END)
dnslog = f"{RUN}/dns.log"; open(dnslog, "a").close(); dfh = open(dnslog); dfh.seek(0, 2); last_q = {}
while True:
    select.select([kmsg], [], [], 0.5)
    while True:
        try: rec = os.read(kmsg, 8192).decode(errors="replace")
        except BlockingIOError: break
        except OSError: continue
        m = kre.search(rec)
        if not m: continue
        dev, pid, rest = m.groups(); name, act = POL.get(pid, (pid, "deny"))
        src, dst, dpt = kv(rest, "SRC"), kv(rest, "DST"), kv(rest, "DPT")
        oif = kv(rest, "OUT"); role = "wan" if oif in ("port1", "port2") else "lan"
        u = user_of(src); ustr = f' user="{u}"' if u else ""
        send(dev, f'logid="{"0000000013" if act=="accept" else "0000000013"}" type="traffic" subtype="{"local" if pid=="local" else "forward"}" '
                  f'level="{"notice" if act=="accept" else "warning"}" srcip={src} srcport={kv(rest,"SPT") or 0} '
                  f'srcintf="{kv(rest,"IN")}" dstip={dst} dstport={dpt or 0} dstintf="{oif}" dstintfrole="{role}" '
                  f'proto={kv(rest,"PROTO")} service="{SVC.get(dpt, (kv(rest,"PROTO") or "").upper()+"/"+dpt)}" '
                  f'policyid={0 if pid=="0" else pid} policyname="{name}" action="{act}" sentbyte={kv(rest,"LEN") or 0}{ustr}')
    for l in dfh.readlines():
        q = re.search(r"query\[\w+\] (\S+) from (\S+)", l)
        if q: last_q[q.group(1)] = q.group(2); continue
        b = re.search(r"config (\S+) is (40\.0\.3\.254|45\.0\.0\.254)", l)
        if b:
            src = last_q.get(b.group(1), ""); u = user_of(src)
            send("FG-CAMPUS-A", f'logid="1501054802" type="utm" subtype="dns" eventtype="dns-response" level="warning" '
                 f'srcip={src} qname="{b.group(1)}" action="block" profile="DNS_ETU" catdesc="liste locale DNS_BLOCK_ETU"'
                 + (f' user="{u}"' if u else ""))
