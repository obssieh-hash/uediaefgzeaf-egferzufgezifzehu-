#!/usr/bin/env python3
"""Schéma réseau de la maquette GNS3 Université Hodan (SVG -> PNG) avec icônes."""
import subprocess, os
H = os.path.dirname(os.path.abspath(__file__))
W, HT = 2400, 1720
o = []
F = 'font-family="DejaVu Sans, Arial, sans-serif"'
def txt(x, y, s, size=13, w="normal", c="#1a1a1a", a="middle"):
    o.append(f'<text x="{x}" y="{y}" {F} font-size="{size}" font-weight="{w}" fill="{c}" text-anchor="{a}">{s}</text>')
def lines(x, y, arr, size=12, c="#1a1a1a", first_bold=True, gap=15):
    for i, s in enumerate(arr):
        txt(x, y + i * gap, s, size if i else size + 1, "bold" if (i == 0 and first_bold) else "normal", c)
def zone(x, y, w, h, title, fill, stroke):
    o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="16" fill="{fill}" stroke="{stroke}" stroke-width="2.5"/>')
    o.append(f'<rect x="{x}" y="{y}" width="{w}" height="34" rx="16" fill="{stroke}"/>'
             f'<rect x="{x}" y="{y+18}" width="{w}" height="16" fill="{stroke}"/>')
    txt(x + 18, y + 23, title, 16, "bold", "#ffffff", "start")
def link(x1, y1, x2, y2, l1="", l2="", c="#4d4d4d", wd=2.2, dash="", p1=0.28, p2=0.68):
    o.append(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{c}" stroke-width="{wd}" {dash}/>')
    for lab, p in ((l1, p1), (l2, p2)):
        if lab:
            lx, ly = x1 + (x2 - x1) * p, y1 + (y2 - y1) * p
            wdt = 7.2 * len(lab) + 8
            o.append(f'<rect x="{lx-wdt/2}" y="{ly-9}" width="{wdt}" height="17" rx="4" fill="#ffffff" stroke="#9aa7b8" stroke-width="0.8"/>')
            txt(lx, ly + 4, lab, 11, "bold", "#1f3864")

# ---------- icônes (centrées sur x,y) ----------
def router(x, y):
    o.append(f'<ellipse cx="{x}" cy="{y+10}" rx="34" ry="11" fill="#1d5a8a"/>'
             f'<rect x="{x-34}" y="{y-10}" width="68" height="20" fill="#2b7bb9"/>'
             f'<ellipse cx="{x}" cy="{y-10}" rx="34" ry="11" fill="#4a9bd6" stroke="#1d5a8a"/>')
    for dx, dy in ((-14, -4), (14, 4)):
        o.append(f'<path d="M{x-20} {y-10} L{x+20} {y-10} M{x} {y-18} L{x} {y-2}" stroke="#ffffff" stroke-width="2.4"/>')
        break
    o.append(f'<path d="M{x+14} {y-14} L{x+20} {y-10} L{x+14} {y-6} M{x-14} {y-14} L{x-20} {y-10} L{x-14} {y-6}" '
             f'stroke="#fff" stroke-width="2" fill="none"/>')
def firewall(x, y, c="#c0392b"):
    o.append(f'<rect x="{x-36}" y="{y-24}" width="72" height="48" rx="4" fill="{c}" stroke="#7b1f17" stroke-width="2"/>')
    for r in range(4):
        yy = y - 24 + r * 12
        o.append(f'<line x1="{x-36}" y1="{yy}" x2="{x+36}" y2="{yy}" stroke="#f5b7b1" stroke-width="1.4"/>')
        for k in range(4):
            xx = x - 36 + (k * 18) + (9 if r % 2 else 0)
            if x - 36 < xx < x + 36:
                o.append(f'<line x1="{xx}" y1="{yy}" x2="{xx}" y2="{yy+12}" stroke="#f5b7b1" stroke-width="1.4"/>')
def switch(x, y, c="#2e86c1", l3=False):
    o.append(f'<polygon points="{x-40},{y-6} {x-28},{y-18} {x+40},{y-18} {x+28},{y-6}" fill="#85c1e9" stroke="#1b4f72"/>'
             f'<rect x="{x-40}" y="{y-6}" width="68" height="22" fill="{c}" stroke="#1b4f72"/>'
             f'<polygon points="{x+28},{y-6} {x+40},{y-18} {x+40},{y+4} {x+28},{y+16}" fill="#1b4f72"/>')
    o.append(f'<path d="M{x-30} {y+2} h20 m-5 -4 l5 4 l-5 4 M{x+18} {y+9} h-20 m5 -4 l-5 4 l5 4" stroke="#fff" stroke-width="2" fill="none"/>')
    if l3: txt(x - 6, y - 8, "L2", 9, "bold", "#1b4f72")
def pc(x, y, c="#5d6d7e"):
    o.append(f'<rect x="{x-24}" y="{y-22}" width="48" height="32" rx="3" fill="{c}"/>'
             f'<rect x="{x-20}" y="{y-18}" width="40" height="24" fill="#d6eaf8"/>'
             f'<rect x="{x-5}" y="{y+10}" width="10" height="7" fill="{c}"/><rect x="{x-16}" y="{y+17}" width="32" height="5" rx="2" fill="{c}"/>')
def server(x, y, c="#566573"):
    o.append(f'<rect x="{x-18}" y="{y-26}" width="36" height="50" rx="3" fill="{c}" stroke="#2c3e50"/>')
    for k in range(4):
        o.append(f'<rect x="{x-13}" y="{y-20+k*11}" width="26" height="6" rx="1" fill="#aab7b8"/>'
                 f'<circle cx="{x+9}" cy="{y-17+k*11}" r="1.6" fill="#2ecc71"/>')
def cloud(x, y):
    o.append(f'<g fill="#eaf2f8" stroke="#7f8c8d" stroke-width="2">'
             f'<ellipse cx="{x-40}" cy="{y+8}" rx="38" ry="26"/><ellipse cx="{x}" cy="{y-10}" rx="46" ry="34"/>'
             f'<ellipse cx="{x+44}" cy="{y+8}" rx="38" ry="26"/><rect x="{x-60}" y="{y+4}" width="120" height="30" stroke="none"/></g>')

o.append(f'<rect width="{W}" height="{HT}" fill="#ffffff"/>')
txt(W / 2, 44, "Université Hodan — Topologie de la maquette GNS3", 28, "bold", "#1f3864")
txt(W / 2, 72, "FortiGate F200 · routeurs Cisco 3745 · switch cœur IOSvL2 · VPCS / VM Debian", 15, "normal", "#566573")

# ---------- zones ----------
zone(720, 95, 960, 420, "INTERNET SIMULÉ", "#f7f9fa", "#7f8c8d")
zone(40, 95, 560, 470, "CENTRE DE CALCUL PARTENAIRE", "#f4f0fb", "#6c4fa3")
zone(1800, 95, 560, 470, "CAMPUS 2", "#f0f8ec", "#3d7d2a")
zone(40, 600, 2320, 1090, "CAMPUS PRINCIPAL", "#f2f7fc", "#1f6f8b")

# ---------- liens (dessinés avant les icônes) ----------
o.append('<rect x="1820" y="745" width="300" height="225" rx="12" fill="#fdecea" stroke="#c0392b" stroke-width="2"/>')
P = dict(EXT=(1200, 175), FAI1=(960, 300), FAI2=(1440, 300), SWW1=(960, 445), SWW2=(1440, 445),
         FGC=(320, 300), SWC=(320, 405), N1=(200, 495), N2=(440, 495),
         FG2=(2080, 300), SW2=(2080, 405), C2=(1960, 495), C2S=(2200, 495),
         FGA=(1000, 690), FGB=(1400, 690), DMZ=(520, 800), MOO=(400, 905), MAI=(640, 905),
         CORE=(1200, 900), SAL=(1960, 800), PSAL=(1960, 905))
def L(a, b, la="", lb="", **k): link(*P[a], *P[b], la, lb, **k)
L("EXT", "FAI1", "eth0", "Fa2/0", p1=0.5, p2=0.8)
L("FAI1", "FAI2", "Fa1/0", "Fa1/0", wd=3.5, c="#7f8c8d")
L("FAI1", "SWW1", "Fa0/0", "e0"); L("FAI2", "SWW2", "Fa0/0", "e0")
L("FAI1", "FGC", "Fa0/1", "port1"); L("FAI2", "FG2", "Fa0/1", "port1")
L("SWW1", "FGA", "e1", "port1", p2=0.78); L("SWW1", "FGB", "e2", "port1", p1=0.22, p2=0.86)
L("SWW2", "FGA", "e1", "port2", p1=0.22, p2=0.86); L("SWW2", "FGB", "e2", "port2", p2=0.78)
link(1036, 680, 1364, 680, "port5", "port5", c="#c0392b", wd=3); link(1036, 700, 1364, 700, "port6", "port6", c="#c0392b", wd=3, p1=0.3, p2=0.7)
txt(1200, 668, "HA heartbeat", 12, "bold", "#c0392b")
L("FGA", "DMZ", "port4", "e0", p1=0.2, p2=0.75); L("FGB", "DMZ", "port4", "e1", p1=0.1, p2=0.8)
L("DMZ", "MOO", "e2", "eth0"); L("DMZ", "MAI", "e3", "eth0")
L("FGA", "CORE", "port3", "Gi0/0", p1=0.42, p2=0.75); L("FGB", "CORE", "port3", "Gi0/1", p1=0.42, p2=0.75)
L("CORE", "SAL", "Gi0/2", "e0 trunk", p1=0.2, p2=0.72); L("SAL", "PSAL", "e1", "e0")
L("FGC", "SWC", "port2", "e0"); L("SWC", "N1", "e1", "eth0"); L("SWC", "N2", "e2", "eth0")
L("FG2", "SW2", "port2", "e0"); L("SW2", "C2", "e1", "e0"); L("SW2", "C2S", "e2", "e0")
# tunnels
o.append(f'<path d="M965 650 C 700 560, 500 420, 360 330" stroke="#6c4fa3" stroke-width="3" stroke-dasharray="10 7" fill="none"/>')
o.append(f'<path d="M1435 650 C 1700 560, 1900 420, 2040 330" stroke="#3d7d2a" stroke-width="3" stroke-dasharray="10 7" fill="none"/>')
txt(640, 588, "IPsec VPN_CALCUL (certificats) · 48.0.0.10/32 ↔ 10.0.60.10/32 TCP 22", 12, "bold", "#6c4fa3")
txt(1760, 588, "IPsec VPN_C2 (clé partagée) · WAN2, secours WAN1", 12, "bold", "#3d7d2a")

# ---------- VLAN (blocs) ----------
VL = [("VLAN 10 · SERVEURS", "10.0.0.0/24 · gw 10.0.0.254", "#e9f5e1", "#4d8b31",
       [("srv", "SRV-SCOL", "10.0.0.10", "8443", "Gi0/3"), ("srv", "SRV-EXAM", "10.0.0.20", "443", "Gi1/0")]),
      ("VLAN 20 · IT", "20.0.0.0/24 · gw 20.0.0.254", "#e9f5e1", "#4d8b31",
       [("srv", "SRV-LDAP", "20.0.0.5", "LDAP+RADIUS", "Gi1/1"), ("srv", "SRV-CA", "20.0.0.6", "PKI", "Gi1/2"),
        ("srv", "SRV-SIEM", "20.0.0.7", "syslog", "Gi1/3"), ("pc", "PC-ADM-IT", "20.0.0.10", "", "Gi2/0")]),
      ("VLAN 30 · ENS.", "30.0.0.0/24 · gw .254", "#e8f1fb", "#2e6da4", [("pc", "PC-ENS", "30.0.0.10", "", "Gi2/1")]),
      ("VLAN 35 · ADM.", "35.0.0.0/24 · gw .254", "#e8f1fb", "#2e6da4", [("pc", "PC-ADM", "35.0.0.10", "", "Gi2/2")]),
      ("VLAN 40 · ÉTUDIANTS BYOD", "40.0.0.0/22 · gw 40.0.3.254 · portail captif", "#fff6dc", "#b7860b",
       [("pc", "PC-ETU1", "40.0.0.11", "", "Gi2/3"), ("pc", "PC-ETU2", "40.0.0.12", "", "Gi3/0"), ("pc", "PC-ETU3", "40.0.0.13", "", "Gi3/1")]),
      ("VLAN 48 · RECHERCHE", "48.0.0.0/24 · gw .254", "#f1ecfa", "#6c4fa3", [("pc", "PC-RECH", "48.0.0.10", "", "Gi3/2")])]
x = 70; Y = 1170; SL = 140
for name, net, fill, st, hosts in VL:
    w = max(len(hosts) * SL + 30, 200 if len(hosts) == 1 else 0)
    cx = x + w / 2
    ports = ", ".join(h[4] for h in hosts)
    link(1200, 916, cx, Y, "", ports, c=st, wd=2.2, p2=0.88)
    o.append(f'<rect x="{x}" y="{Y}" width="{w}" height="300" rx="12" fill="{fill}" stroke="{st}" stroke-width="2"/>')
    txt(cx, Y + 26, name, 15, "bold", st); txt(cx, Y + 46, net, 12, "normal", "#333333")
    hx = x + (w - len(hosts) * SL) / 2 + SL / 2
    for kind, hn, ip, svc, port in hosts:
        (server if kind == "srv" else pc)(hx, Y + 110)
        lines(hx, Y + 165, [hn, ip] + ([svc] if svc else []) + [f"SW-CŒUR {port}"], 12)
        hx += SL
    x += w + 18

# ---------- icônes ----------
cloud(*P["EXT"]); pc(1200, 172); lines(1200, 228, ["PC-EXT / « Internet »", "8.8.8.8/24 · gw 8.8.8.1"], 12)
router(*P["FAI1"]); [txt(915, 335 + i*14, l, 12 if i==0 else 11, "bold" if i==0 else "normal", a="end") for i, l in enumerate(["FAI-1 · Cisco 3745", "Fa0/0 193.0.0.62/26", "Fa0/1 193.0.0.94/29", "Fa1/0 100.64.0.1/30", "Fa2/0 8.8.8.1/24"])]
router(*P["FAI2"]); [txt(1485, 335 + i*14, l, 12 if i==0 else 11, "bold" if i==0 else "normal", a="start") for i, l in enumerate(["FAI-2 · Cisco 3745", "Fa0/0 172.0.0.30/27", "Fa0/1 172.0.0.46/28", "Fa1/0 100.64.0.2/30"])]
switch(*P["SWW1"]); txt(1008, 450, "SW-WAN1 · 193.0.0.0/26", 12, "bold", a="start")
switch(*P["SWW2"]); txt(1488, 450, "SW-WAN2 · 172.0.0.0/27", 12, "bold", a="start")
firewall(*P["FGC"]); lines(320, 232, ["FG-CALCUL · FortiGate F200", "port1 193.0.0.90/29 · port2 10.0.60.254/24"], 12, gap=16)
switch(*P["SWC"]); txt(395, 410, "SW-CALC", 12, "bold", a="start")
server(*P["N1"]); lines(200, 540, ["NŒUD-CALCUL", "10.0.60.10 · SSH"], 12)
server(*P["N2"]); lines(440, 540, ["NŒUD-2", "10.0.60.11"], 12)
firewall(*P["FG2"]); lines(2080, 232, ["FG-CAMPUS2 · FortiGate F200", "port1 172.0.0.40/28 · port2 trunk 50/51"], 12, gap=16)
switch(*P["SW2"]); txt(2155, 410, "SW-C2", 12, "bold", a="start")
pc(*P["C2"]); lines(1960, 535, ["PC-C2 · VLAN 50", "10.0.50.10"], 12)
pc(*P["C2S"]); lines(2200, 535, ["PC-C2-SALLE · VLAN 51", "10.0.51.10"], 12)
firewall(*P["FGA"]); lines(1000, 740, ["FG-CAMPUS-A", "F200 · HA primaire"], 12)
firewall(*P["FGB"], "#d35400"); lines(1400, 740, ["FG-CAMPUS-B", "F200 · HA secondaire"], 12)
o.append('<rect x="1500" y="650" width="260" height="62" rx="8" fill="#ffffff" stroke="#c0392b"/>')
lines(1630, 670, ["port1 193.0.0.1/26 · port2 172.0.0.1/27", "VIP Moodle 193.0.0.2 · Mail 193.0.0.3", "port3 trunk · port4 60.0.0.254"], 10, first_bold=False, gap=14)
o.append('<rect x="290" y="760" width="460" height="230" rx="12" fill="none" stroke="#b9770e" stroke-width="2" stroke-dasharray="6 4"/>')
txt(310, 782, "DMZ 60.0.0.0/24", 13, "bold", "#b9770e", "start")
switch(*P["DMZ"]); txt(600, 806, "SW-DMZ", 12, "bold", a="start")
server(*P["MOO"]); lines(400, 950, ["SRV-MOODLE", "60.0.0.10 · 443"], 12)
server(*P["MAI"]); lines(640, 950, ["SRV-MAIL", "60.0.0.11 · 443/993"], 12)
switch(*P["CORE"], "#1b4f72", l3=True); txt(1150, 898, "SW-CŒUR · IOSvL2", 13, "bold", a="end"); txt(1150, 914, "trunk 10,20,30,35,40,45,48", 11, a="end")
txt(1970, 767, "VLAN 45 · SALLES-EXAMEN", 13, "bold", "#c0392b")
switch(*P["SAL"]); txt(2040, 805, "SW-SALLES", 12, "bold", a="start")
pc(*P["PSAL"]); lines(1960, 945, ["PC-SALLE", "45.0.0.10 · gw 45.0.0.254"], 12)

# légende
o.append('<rect x="1700" y="1490" width="640" height="180" rx="10" fill="#ffffff" stroke="#bfbfbf"/>')
txt(1720, 1515, "Légende", 14, "bold", a="start")
router(1745, 1550); txt(1790, 1555, "Routeur Cisco 3745", 12, a="start")
firewall(1745, 1615); txt(1790, 1620, "FortiGate F200", 12, a="start")
switch(1990, 1550); txt(2040, 1555, "Switch", 12, a="start")
server(1990, 1620); txt(2040, 1625, "Serveur (VM)", 12, a="start")
pc(2200, 1550); txt(2235, 1555, "Poste", 12, a="start")
o.append('<line x1="2170" y1="1620" x2="2220" y2="1620" stroke="#6c4fa3" stroke-width="3" stroke-dasharray="10 7"/>')
txt(2230, 1625, "Tunnel IPsec", 12, a="start")

svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{HT}" viewBox="0 0 {W} {HT}">' + "".join(o) + "</svg>"
open(os.path.join(H, "topologie_projet.svg"), "w", encoding="utf-8").write(svg)
subprocess.run(["rsvg-convert", "-w", str(W * 2), "-o", os.path.join(H, "topologie_projet.png"), os.path.join(H, "topologie_projet.svg")], check=True)
print("ok")
