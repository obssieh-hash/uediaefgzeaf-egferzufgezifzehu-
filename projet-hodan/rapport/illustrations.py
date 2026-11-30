#!/usr/bin/env python3
"""Illustrations des équipements utilisés (SVG -> PNG), pour le rapport."""
import os, subprocess
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "images"); os.makedirs(D, exist_ok=True)
F = 'font-family="DejaVu Sans, Arial, sans-serif"'

def save(name, w, h, body, bg="#ffffff"):
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">'
           f'<defs><linearGradient id="metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4f57"/>'
           f'<stop offset="0.5" stop-color="#2c3036"/><stop offset="1" stop-color="#1c1f23"/></linearGradient>'
           f'<linearGradient id="beige" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfd3d6"/>'
           f'<stop offset="1" stop-color="#9ea4a9"/></linearGradient>'
           f'<linearGradient id="blue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d6e9e"/>'
           f'<stop offset="1" stop-color="#23476b"/></linearGradient>'
           f'<filter id="sh" x="-5%" y="-5%" width="110%" height="130%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-opacity="0.35"/></filter></defs>'
           f'<rect width="{w}" height="{h}" fill="{bg}"/>{body}</svg>')
    p = os.path.join(D, name)
    open(p + ".svg", "w").write(svg)
    subprocess.run(["rsvg-convert", "-w", str(w * 2), "-o", p + ".png", p + ".svg"], check=True)

def t(x, y, s, size=12, c="#ffffff", w="normal", a="middle"):
    return f'<text x="{x}" y="{y}" {F} font-size="{size}" font-weight="{w}" fill="{c}" text-anchor="{a}">{s}</text>'
def rj45(x, y, led=True):
    s = (f'<rect x="{x}" y="{y}" width="22" height="18" rx="2" fill="#0d0f12" stroke="#777" stroke-width="0.8"/>'
         f'<rect x="{x+6}" y="{y+12}" width="10" height="6" fill="#2a2d31"/>')
    if led: s += f'<rect x="{x+2}" y="{y+1}" width="4" height="2" fill="#39d353"/><rect x="{x+16}" y="{y+1}" width="4" height="2" fill="#f0b429"/>'
    return s
def sfp(x, y, w=22):
    return f'<rect x="{x}" y="{y}" width="{w}" height="14" rx="1" fill="#0d0f12" stroke="#9aa" stroke-width="0.8"/><rect x="{x+3}" y="{y+3}" width="{w-6}" height="8" fill="#3a3f45"/>'
def label(x, y, s, size=9): return t(x, y, s, size, "#c9d1d9")

# ---------- 1. FortiGate F200 (face avant, 1U) ----------
b = '<g filter="url(#sh)"><rect x="20" y="30" width="1060" height="120" rx="6" fill="url(#metal)"/></g>'
b += '<rect x="20" y="30" width="1060" height="8" rx="3" fill="#5a6068"/>'
b += '<rect x="34" y="52" width="150" height="86" rx="4" fill="#1a1d21"/>' + t(109, 82, "FortiGate", 17, "#ffffff", "bold") + t(109, 104, "200F", 22, "#e8433a", "bold")
b += t(109, 126, "Pare-feu nouvelle génération", 8.5, "#aab")
for i, (n, c) in enumerate([("PWR", "#39d353"), ("STATUS", "#39d353"), ("ALARM", "#555"), ("HA", "#39d353")]):
    b += f'<circle cx="{210}" cy="{60+i*20}" r="4" fill="{c}"/>' + t(222, 64 + i * 20, n, 8, "#c9d1d9", a="start")
b += rj45(290, 62) + rj45(290, 100) + label(301, 58, "MGMT") + label(301, 132, "HA")
b += '<rect x="330" y="80" width="26" height="12" rx="2" fill="#0d0f12" stroke="#777"/>' + label(343, 74, "USB") + label(343, 106, "CONSOLE")
b += rj45(332, 112, False)
for g in range(2):
    x0 = 390 + g * 210
    for i in range(4):
        b += rj45(x0 + i * 48, 62) + rj45(x0 + i * 48, 100)
        b += label(x0 + i * 48 + 11, 57, str(g * 8 + i * 2 + 1)) + label(x0 + i * 48 + 11, 131, str(g * 8 + i * 2 + 2))
b += label(595, 145, "ports 1 à 16 (GE RJ45)  —  port1 WAN1 · port2 WAN2 · port3 trunk · port4 DMZ · port5/6 HA", 9)
for i in range(4):
    b += sfp(830 + i * 34, 64) + sfp(830 + i * 34, 102)
b += label(893, 58, "GE SFP 17-24")
for i in range(4):
    b += sfp(980 + (i % 2) * 40, 64 + (i // 2) * 38, 30)
b += label(1015, 58, "10GE SFP+ X1-X4")
save("fortigate_f200", 1100, 170, b)

# ---------- 2. Cisco 3745 (vue arrière, 3U) ----------
b = '<g filter="url(#sh)"><rect x="20" y="20" width="1060" height="300" rx="6" fill="url(#beige)"/></g>'
b += '<rect x="20" y="20" width="1060" height="10" rx="3" fill="#e3e6e8"/>'
b += t(70, 300, "CISCO 3745", 15, "#1b2a3a", "bold", "start") + t(70, 312, "Routeur multiservices · 3U", 9, "#33414e", a="start")
slots = [("Slot 1 — NM-1FE-TX", True), ("Slot 2 — NM-1FE-TX", True), ("Slot 3 — libre", False), ("Slot 4 — libre", False)]
for i, (n, occ) in enumerate(slots):
    x = 60 + (i % 2) * 470; y = 50 + (i // 2) * 105
    b += f'<rect x="{x}" y="{y}" width="450" height="90" rx="4" fill="{"#2f3b47" if occ else "#b7bcc0"}" stroke="#56606a" stroke-width="2"/>'
    for sx in (x + 12, x + 426):
        b += f'<circle cx="{sx+6}" cy="{y+45}" r="6" fill="#d0d4d8" stroke="#555"/>'
    b += t(x + 225, y + 22, n, 12, "#ffffff" if occ else "#4b5560", "bold")
    if occ:
        b += rj45(x + 200, y + 40) + t(x + 211, y + 80, f"Fa{i+1}/0", 11, "#f0b429", "bold")
        b += t(x + 110, y + 55, "FAST ETHERNET", 9, "#c9d1d9") + f'<circle cx="{x+250}" cy="{y+50}" r="4" fill="#39d353"/>'
b += '<rect x="60" y="262" width="560" height="22" rx="3" fill="#2f3b47"/>'
b += rj45(470, 262) + rj45(520, 262) + t(481, 258, "Fa0/0", 10, "#1b2a3a", "bold") + t(531, 258, "Fa0/1", 10, "#1b2a3a", "bold")
b += rj45(380, 262, False) + rj45(420, 262, False) + t(391, 258, "CON", 9, "#1b2a3a") + t(431, 258, "AUX", 9, "#1b2a3a")
b += t(200, 277, "ports intégrés GT96100-FE", 10, "#c9d1d9")
b += '<rect x="660" y="255" width="380" height="45" rx="4" fill="#8d9398"/>' + t(850, 282, "Alimentation · interrupteur", 11, "#1b2a3a")
b += '<circle cx="1000" cy="277" r="12" fill="#1b2a3a"/>'
save("cisco_3745", 1100, 340, b)

# ---------- 3. Switch IOSvL2 (SW-CŒUR, 16 ports) ----------
b = '<g filter="url(#sh)"><rect x="20" y="30" width="1060" height="110" rx="6" fill="url(#blue)"/></g>'
b += '<rect x="20" y="30" width="1060" height="8" rx="3" fill="#5b8ab8"/>'
b += t(120, 80, "SW-CŒUR", 18, "#ffffff", "bold") + t(120, 102, "Cisco IOSvL2 (virtuel)", 11, "#d6e4f0") + t(120, 120, "commutateur cœur L2 · 802.1Q", 9, "#d6e4f0")
for s in range(4):
    for p in range(4):
        x = 250 + s * 200 + p * 44
        b += rj45(x, 74) + t(x + 11, 68, f"Gi{s}/{p}", 9, "#ffffff")
    b += f'<rect x="{248+s*200}" y="98" width="178" height="3" fill="#9cc3e6"/>'
b += t(650, 128, "Gi0/0–0/1 trunks FortiGate · Gi0/2 trunk SW-SALLES · Gi0/3–Gi3/2 accès VLAN 10/20/30/35/40/48", 9.5, "#ffffff")
save("switch_iosvl2", 1100, 160, b)

# ---------- 4. Switch Ethernet GNS3 (8 ports) ----------
b = '<g filter="url(#sh)"><rect x="20" y="30" width="660" height="90" rx="6" fill="#5f6b77"/></g>'
b += t(110, 72, "Ethernet switch", 14, "#fff", "bold") + t(110, 92, "GNS3 intégré", 11, "#e1e6ea")
for p in range(8):
    b += rj45(220 + p * 52, 62) + t(231 + p * 52, 56, f"e{p}", 10, "#fff")
b += t(430, 110, "ports access / dot1q — SW-WAN1, SW-WAN2, SW-DMZ, SW-SALLES, SW-C2, SW-CALC", 9, "#ffffff")
save("switch_gns3", 700, 140, b)

# ---------- 5. Serveur Debian 1U ----------
b = '<g filter="url(#sh)"><rect x="20" y="30" width="660" height="80" rx="5" fill="url(#metal)"/></g>'
for i in range(8):
    b += f'<rect x="{40+i*52}" y="45" width="46" height="50" rx="3" fill="#24282d" stroke="#5b6168"/>'
    b += f'<rect x="{46+i*52}" y="52" width="34" height="6" fill="#4b525a"/><circle cx="{80+i*52}" cy="88" r="2.5" fill="#39d353"/>'
b += t(560, 66, "Serveur Debian 12", 13, "#fff", "bold") + t(560, 84, "VM QEMU / conteneur", 10, "#c9d1d9")
b += '<circle cx="650" cy="70" r="9" fill="#1b1e22" stroke="#39d353" stroke-width="2"/>'
save("serveur_debian", 700, 130, b)

# ---------- 6. Poste de travail (VM) ----------
b = '<g filter="url(#sh)"><rect x="40" y="20" width="300" height="190" rx="10" fill="#2b2f35"/></g>'
b += '<rect x="54" y="34" width="272" height="160" rx="4" fill="#dbe9f6"/>'
b += '<rect x="54" y="34" width="272" height="20" fill="#3d6e9e"/>' + t(190, 48, "Portail captif — Université Hodan", 9.5, "#fff")
b += '<rect x="110" y="80" width="160" height="16" rx="3" fill="#fff" stroke="#9ab"/>' + t(116, 92, "utilisateur", 9, "#789", a="start")
b += '<rect x="110" y="104" width="160" height="16" rx="3" fill="#fff" stroke="#9ab"/>' + t(116, 116, "mot de passe + code", 9, "#789", a="start")
b += '<rect x="150" y="132" width="80" height="20" rx="4" fill="#2e7d32"/>' + t(190, 146, "Connexion", 10, "#fff", "bold")
b += '<rect x="170" y="210" width="40" height="30" fill="#3a3f45"/><rect x="120" y="240" width="140" height="12" rx="4" fill="#3a3f45"/>'
b += '<g filter="url(#sh)"><rect x="390" y="40" width="110" height="212" rx="8" fill="#2b2f35"/></g>'
b += '<rect x="404" y="62" width="82" height="10" rx="2" fill="#4b525a"/><rect x="404" y="80" width="82" height="10" rx="2" fill="#4b525a"/>'
b += '<circle cx="445" cy="215" r="10" fill="#1b1e22" stroke="#39d353" stroke-width="2"/>'
save("poste_vm", 540, 270, b)

# ---------- 7. VPCS ----------
b = '<g filter="url(#sh)"><rect x="20" y="20" width="560" height="220" rx="8" fill="#101418"/></g>'
b += '<rect x="20" y="20" width="560" height="26" rx="8" fill="#3b4148"/><rect x="20" y="36" width="560" height="10" fill="#3b4148"/>'
b += ''.join(f'<circle cx="{40+i*20}" cy="33" r="6" fill="{c}"/>' for i, c in enumerate(["#ff5f56", "#ffbd2e", "#27c93f"]))
b += t(300, 37, "PC-SALLE — console VPCS", 11, "#e6edf3")
L = ["PC-SALLE&gt; ip 45.0.0.10/24 45.0.0.254", "Checking for duplicate address...", "PC-SALLE : 45.0.0.10 255.255.255.0 gateway 45.0.0.254",
     "PC-SALLE&gt; ping 10.0.0.20", "84 bytes from 10.0.0.20 icmp_seq=1 ttl=63 time=2.4 ms", "PC-SALLE&gt; save", "Saving startup configuration to startup.vpc ... done"]
for i, l in enumerate(L):
    b += f'<text x="36" y="{72+i*22}" font-family="DejaVu Sans Mono, monospace" font-size="12" fill="{"#7ee787" if "&gt;" in l else "#c9d1d9"}">{l}</text>'
save("vpcs", 600, 260, b)
print("illustrations :", sorted(f for f in os.listdir(D) if f.endswith(".png")))
