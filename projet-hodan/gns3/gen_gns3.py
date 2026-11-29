#!/usr/bin/env python3
"""Génère le projet GNS3 portable Universite_Hodan.gns3project
(project.gns3 + configs de démarrage des routeurs Cisco 3745 + IP des VPCS)
et l'image topologie_gns3.png (même placement, noms d'interfaces sur les câbles)."""
import json, os, re, uuid, zipfile, subprocess

H = os.path.dirname(os.path.abspath(__file__))
CFG = os.path.join(H, "..", "configs")
NS = uuid.UUID("5f0c5a4e-0b7a-4c55-9d3e-686f64616e33")
uid = lambda s: str(uuid.uuid5(NS, s))

# ---------- images (à adapter au nom exact de vos fichiers) ----------
IMG_C3745 = "c3745-adventerprisek9-mz.124-25d.image"
IMG_FGT = "FGT_VM64_KVM-v7.2.8.F-build1639-FORTINET.out.kvm.qcow2"
IMG_L2 = "vios_l2-adventerprisek9-m.vmdk.SSA.152-4.0.55.E"
IMG_DEB = "debian-12-genericcloud-amd64.qcow2"

nodes, links, drawings = [], [], []
N = {}
dyn_id = [0]

def node(name, ntype, x, y, symbol, props, **extra):
    n = {"compute_id": "local", "name": name, "node_id": uid(name), "node_type": ntype,
         "x": x, "y": y, "z": 1, "symbol": symbol, "properties": props, "console_type": "telnet",
         "console_auto_start": False, "locked": False,
         "label": {"text": name, "x": None, "y": -25, "rotation": 0,
                   "style": "font-family: TypeWriter;font-size: 10.0;font-weight: bold;fill: #000000;fill-opacity: 1.0;"}}
    n.update(extra); nodes.append(n); N[name] = n; return n

def c3745(name, x, y, slots):
    dyn_id[0] += 1
    p = {"platform": "c3745", "image": IMG_C3745, "ram": 256, "nvram": 256, "dynamips_id": dyn_id[0],
         "slot0": "GT96100-FE", "idlepc": "", "mac_addr": None}
    for i, s in enumerate(slots, 1): p[f"slot{i}"] = s
    p = {k: v for k, v in p.items() if v is not None}
    return node(name, "dynamips", x, y, ":/symbols/router.svg", p)

def fgt(name, x, y, adapters=10):
    return node(name, "qemu", x, y, ":/symbols/classic/firewall.svg",
                {"platform": "x86_64", "hda_disk_image": IMG_FGT, "ram": 2048, "cpus": 1, "adapters": adapters,
                 "adapter_type": "virtio-net-pci", "options": "-nographic", "on_close": "power_off"},
                port_name_format="port{port1}", port_segment_size=0, first_port_name="")

def vm(name, x, y, ram=512, symbol=":/symbols/qemu_guest.svg"):
    return node(name, "qemu", x, y, symbol,
                {"platform": "x86_64", "hda_disk_image": IMG_DEB, "ram": ram, "cpus": 1, "adapters": 1,
                 "adapter_type": "virtio-net-pci", "on_close": "power_off"},
                port_name_format="eth{0}", port_segment_size=0, first_port_name="")

def vpcs(name, x, y): return node(name, "vpcs", x, y, ":/symbols/vpcs_guest.svg", {})

def switch(name, x, y, ports):  # ports = [(type, vlan), ...]
    return node(name, "ethernet_switch", x, y, ":/symbols/ethernet_switch.svg",
                {"ports_mapping": [{"name": f"Ethernet{i}", "port_number": i, "type": t, "vlan": v, "ethertype": ""}
                                   for i, (t, v) in enumerate(ports)]}, console_type="none")

def iosvl2(name, x, y):
    return node(name, "qemu", x, y, ":/symbols/multilayer_switch.svg",
                {"platform": "x86_64", "hda_disk_image": IMG_L2, "ram": 768, "cpus": 1, "adapters": 16,
                 "adapter_type": "e1000", "on_close": "power_off"},
                port_name_format="Gi{segment0}/{port0}", port_segment_size=4, first_port_name="")

def ifname(n, a, p):
    t = n["node_type"]
    if t == "dynamips": return f"Fa{a}/{p}"
    if t == "ethernet_switch": return f"e{p}"
    if t == "vpcs": return "e0"
    f = n.get("port_name_format", "eth{0}")
    if "segment0" in f: return f"Gi{a // 4}/{a % 4}"
    return f.replace("{port1}", str(a + 1)).replace("{0}", str(a))

def ap(n, port):  # nom d'interface -> (adapter, port)
    t = n["node_type"]
    if t == "dynamips":
        a, p = re.match(r"Fa(\d)/(\d)", port).groups(); return int(a), int(p)
    if t == "ethernet_switch": return 0, int(port[1:])
    if t == "vpcs": return 0, 0
    if port.startswith("Gi"):
        s, p = re.match(r"Gi(\d)/(\d)", port).groups(); return int(s) * 4 + int(p), 0
    if port.startswith("port"): return int(port[4:]) - 1, 0
    return int(port[3:]), 0

def link(a, pa, b, pb):
    na, nb = N[a], N[b]
    (aa, ppa), (ab, ppb) = ap(na, pa), ap(nb, pb)
    for n, x, y, lab in ((na, aa, ppa, pa), (nb, ab, ppb, pb)):
        assert ifname(n, x, y) == lab, (n["name"], lab, ifname(n, x, y))
    links.append({"link_id": uid(f"{a}:{pa}-{b}:{pb}"), "filters": {}, "suspend": False, "link_style": {},
                  "nodes": [{"node_id": na["node_id"], "adapter_number": aa, "port_number": ppa,
                             "label": {"text": pa, "x": 0, "y": 0, "rotation": 0, "style": "font-size: 9; fill: #1f3864"}},
                            {"node_id": nb["node_id"], "adapter_number": ab, "port_number": ppb,
                             "label": {"text": pb, "x": 0, "y": 0, "rotation": 0, "style": "font-size: 9; fill: #1f3864"}}]})

def zone(x, y, w, h, title, fill, stroke):
    drawings.append({"drawing_id": uid("z" + title), "x": x, "y": y, "z": 0, "rotation": 0, "locked": True,
        "svg": f'<svg height="{h}" width="{w}"><rect height="{h}" width="{w}" fill="{fill}" fill-opacity="0.35" '
               f'stroke="{stroke}" stroke-width="2" rx="12" ry="12"/></svg>'})
    drawings.append({"drawing_id": uid("t" + title), "x": x + 10, "y": y + 4, "z": 2, "rotation": 0, "locked": False,
        "svg": f'<svg height="24" width="{w-20}"><text fill="{stroke}" font-family="Arial" font-size="14" '
               f'font-weight="bold">{title}</text></svg>'})

def note(x, y, txt, w=260):
    lines = txt.split("\n")
    drawings.append({"drawing_id": uid("n" + txt), "x": x, "y": y, "z": 2, "rotation": 0, "locked": False,
        "svg": f'<svg height="{16*len(lines)+4}" width="{w}"><text fill="#000000" font-family="Arial" font-size="10">'
               + "".join(f'<tspan x="0" dy="{14 if i else 12}">{l}</tspan>' for i, l in enumerate(lines)) + "</text></svg>"})

# ---------- NŒUDS ----------
# Internet simulé
vm("PC-EXT", 20, -540, symbol=":/symbols/cloud.svg")
c3745("FAI-1", -200, -440, ["NM-1FE-TX", "NM-1FE-TX"])
c3745("FAI-2", 240, -440, ["NM-1FE-TX"])
switch("SW-WAN1", -200, -320, [("access", 1)] * 8)
switch("SW-WAN2", 240, -320, [("access", 1)] * 8)
# Centre de calcul
fgt("FG-CALCUL", -720, -440)
switch("SW-CALC", -720, -310, [("access", 1)] * 8)
vm("NOEUD-CALCUL", -820, -190); vm("NOEUD-2", -620, -190)
# Campus 2
fgt("FG-CAMPUS2", 720, -440)
switch("SW-C2", 720, -310, [("dot1q", 1), ("access", 50), ("access", 51)] + [("access", 1)] * 5)
vpcs("PC-C2", 630, -190); vpcs("PC-C2-SALLE", 810, -190)
# Campus principal
fgt("FG-CAMPUS-A", -120, -20); fgt("FG-CAMPUS-B", 180, -20)
switch("SW-DMZ", -520, 100, [("access", 1)] * 8)
vm("SRV-MOODLE", -620, 220, symbol=":/symbols/classic/server.svg")
vm("SRV-MAIL", -430, 220, symbol=":/symbols/classic/server.svg")
iosvl2("SW-COEUR", 30, 170)
switch("SW-SALLES", 640, 330, [("dot1q", 1), ("access", 45), ("access", 45)] + [("access", 1)] * 5)
vpcs("PC-SALLE", 640, 470)
srv = [("SRV-SCOL", 768), ("SRV-EXAM", 512), ("SRV-LDAP", 1024), ("SRV-CA", 512), ("SRV-SIEM", 2048)]
for i, (s, r) in enumerate(srv): vm(s, -460 + i * 150, 400, ram=r, symbol=":/symbols/classic/server.svg")
vpcs("PC-ADM-IT", 290, 400)
vm("PC-ENS", -390, 560, ram=1024, symbol=":/symbols/classic/computer.svg"); vpcs("PC-ADM", -240, 560)
vm("PC-ETU1", -90, 560, ram=1024, symbol=":/symbols/classic/computer.svg"); vpcs("PC-ETU2", 60, 560); vpcs("PC-ETU3", 210, 560)
vm("PC-RECH", 360, 560, ram=1024, symbol=":/symbols/classic/computer.svg")

# ---------- CÂBLES ----------
L = [("PC-EXT", "eth0", "FAI-1", "Fa2/0"), ("FAI-1", "Fa1/0", "FAI-2", "Fa1/0"),
     ("FAI-1", "Fa0/0", "SW-WAN1", "e0"), ("FAI-1", "Fa0/1", "FG-CALCUL", "port1"),
     ("FAI-2", "Fa0/0", "SW-WAN2", "e0"), ("FAI-2", "Fa0/1", "FG-CAMPUS2", "port1"),
     ("SW-WAN1", "e1", "FG-CAMPUS-A", "port1"), ("SW-WAN1", "e2", "FG-CAMPUS-B", "port1"),
     ("SW-WAN2", "e1", "FG-CAMPUS-A", "port2"), ("SW-WAN2", "e2", "FG-CAMPUS-B", "port2"),
     ("FG-CAMPUS-A", "port5", "FG-CAMPUS-B", "port5"), ("FG-CAMPUS-A", "port6", "FG-CAMPUS-B", "port6"),
     ("FG-CAMPUS-A", "port4", "SW-DMZ", "e0"), ("FG-CAMPUS-B", "port4", "SW-DMZ", "e1"),
     ("SW-DMZ", "e2", "SRV-MOODLE", "eth0"), ("SW-DMZ", "e3", "SRV-MAIL", "eth0"),
     ("FG-CAMPUS-A", "port3", "SW-COEUR", "Gi0/0"), ("FG-CAMPUS-B", "port3", "SW-COEUR", "Gi0/1"),
     ("SW-COEUR", "Gi0/2", "SW-SALLES", "e0"), ("SW-SALLES", "e1", "PC-SALLE", "e0"),
     ("SW-COEUR", "Gi0/3", "SRV-SCOL", "eth0"), ("SW-COEUR", "Gi1/0", "SRV-EXAM", "eth0"),
     ("SW-COEUR", "Gi1/1", "SRV-LDAP", "eth0"), ("SW-COEUR", "Gi1/2", "SRV-CA", "eth0"),
     ("SW-COEUR", "Gi1/3", "SRV-SIEM", "eth0"), ("SW-COEUR", "Gi2/0", "PC-ADM-IT", "e0"),
     ("SW-COEUR", "Gi2/1", "PC-ENS", "eth0"), ("SW-COEUR", "Gi2/2", "PC-ADM", "e0"),
     ("SW-COEUR", "Gi2/3", "PC-ETU1", "eth0"), ("SW-COEUR", "Gi3/0", "PC-ETU2", "e0"),
     ("SW-COEUR", "Gi3/1", "PC-ETU3", "e0"), ("SW-COEUR", "Gi3/2", "PC-RECH", "eth0"),
     ("FG-CAMPUS2", "port2", "SW-C2", "e0"), ("SW-C2", "e1", "PC-C2", "e0"), ("SW-C2", "e2", "PC-C2-SALLE", "e0"),
     ("FG-CALCUL", "port2", "SW-CALC", "e0"), ("SW-CALC", "e1", "NOEUD-CALCUL", "eth0"), ("SW-CALC", "e2", "NOEUD-2", "eth0")]
for l in L: link(*l)
# un port ne doit servir qu'une fois
used = [(lk["nodes"][i]["node_id"], lk["nodes"][i]["adapter_number"], lk["nodes"][i]["port_number"]) for lk in links for i in (0, 1)]
assert len(used) == len(set(used)), "port utilisé deux fois"

# ---------- ZONES ----------
zone(-420, -610, 880, 370, "INTERNET SIMULÉ (FAI-1 / FAI-2 Cisco 3745)", "#eeeeee", "#7f7f7f")
zone(-900, -480, 440, 360, "CENTRE DE CALCUL 10.0.60.0/24", "#e6e0f5", "#674ea7")
zone(560, -480, 400, 360, "CAMPUS 2 — 10.0.50.0/24, 10.0.51.0/24", "#e2f0d9", "#38761d")
zone(-760, -100, 1540, 740, "CAMPUS PRINCIPAL — cluster HA FortiGate F200", "#ddebf7", "#1f6f8b")
note(-410, -585, "WAN1 193.0.0.0/26 · FAI-1 .62 · FG .1\nVIP Moodle 193.0.0.2 · VIP Mail 193.0.0.3", 300)
note(90, -585, "WAN2 172.0.0.0/27 · FAI-2 .30 · FG .1\nCampus 2 : 172.0.0.40 (FAI-2 .46)", 280)
note(-740, 300, "DMZ 60.0.0.0/24\nMoodle .10 · Mail .11", 160)
note(360, 120, "VLAN 10 SERVEURS 10.0.0.0/24 · 20 IT 20.0.0.0/24\n30 ENS · 35 ADM · 40 ÉTU 40.0.0.0/22\n45 SALLES · 48 RECHERCHE (passerelles .254)", 320)
note(-20, 30, "HA heartbeat port5 + port6", 180)

topo = {"auto_close": True, "auto_open": False, "auto_start": False, "drawing_grid_size": 25, "grid_size": 75,
        "name": "Universite_Hodan", "project_id": uid("projet"), "revision": 9, "scene_height": 1400,
        "scene_width": 2200, "show_grid": False, "show_interface_labels": True, "show_layers": False,
        "snap_to_grid": False, "supplier": None, "variables": None, "type": "topology", "version": "2.2.0", "zoom": 100,
        "topology": {"computes": [], "drawings": drawings, "links": links, "nodes": nodes}}

# ---------- fichiers de démarrage ----------
files = {}
def cisco(path):
    t = open(path, encoding="utf-8").read()
    keep = [l for l in t.splitlines() if l.strip() not in ("enable", "configure terminal", "write memory", "end")]
    return "\n".join(keep) + "\nend\n"
files[f"project-files/dynamips/{N['FAI-1']['node_id']}/configs/i{N['FAI-1']['properties']['dynamips_id']}_startup-config.cfg"] = cisco(f"{CFG}/FAI-1.txt")
files[f"project-files/dynamips/{N['FAI-2']['node_id']}/configs/i{N['FAI-2']['properties']['dynamips_id']}_startup-config.cfg"] = cisco(f"{CFG}/FAI-2.txt")
VP = {"PC-ADM-IT": "ip 20.0.0.10/24 20.0.0.254\nip dns 8.8.8.8", "PC-ADM": "ip 35.0.0.10/24 35.0.0.254\nip dns 8.8.8.8",
      "PC-ETU2": "ip dhcp", "PC-ETU3": "ip dhcp", "PC-SALLE": "ip 45.0.0.10/24 45.0.0.254\nip dns 45.0.0.254",
      "PC-C2": "ip 10.0.50.10/24 10.0.50.254\nip dns 8.8.8.8", "PC-C2-SALLE": "ip 10.0.51.10/24 10.0.51.254\nip dns 8.8.8.8"}
for n, c in VP.items():
    files[f"project-files/vpcs/{N[n]['node_id']}/startup.vpc"] = f"set pcname {n}\n{c}\n"

out = os.path.join(H, "Universite_Hodan.gns3project")
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("project.gns3", json.dumps(topo, indent=4, ensure_ascii=False))
    for p, c in files.items(): z.writestr(p, c)
json.dump(topo, open(os.path.join(H, "Universite_Hodan.gns3"), "w", encoding="utf-8"), indent=4, ensure_ascii=False)
print(f"{len(nodes)} nœuds, {len(links)} câbles, {len(drawings)} dessins, {len(files)} fichiers de démarrage -> {out}")

# ---------- image (même placement que dans GNS3) ----------
COL = {"dynamips": "#f5d48a", "ethernet_switch": "#d9d9d9", "vpcs": "#cfe2f3"}
def color(n):
    if "FG-" in n["name"]: return "#e05a47"
    if n["name"] == "SW-COEUR": return "#9fc5e8"
    if n["node_type"] == "qemu" and n["name"].startswith(("SRV", "NOEUD")): return "#d9ead3"
    return COL.get(n["node_type"], "#fff2cc")
IP = {"PC-EXT": "8.8.8.8", "FAI-1": "Cisco 3745", "FAI-2": "Cisco 3745", "FG-CALCUL": "F200 · 193.0.0.90",
      "FG-CAMPUS2": "F200 · 172.0.0.40", "FG-CAMPUS-A": "F200 HA primaire", "FG-CAMPUS-B": "F200 HA secondaire",
      "NOEUD-CALCUL": "10.0.60.10", "NOEUD-2": "10.0.60.11", "PC-C2": "10.0.50.10", "PC-C2-SALLE": "10.0.51.10",
      "SRV-MOODLE": "60.0.0.10", "SRV-MAIL": "60.0.0.11", "SW-COEUR": "IOSvL2", "PC-SALLE": "45.0.0.10",
      "SRV-SCOL": "10.0.0.10", "SRV-EXAM": "10.0.0.20", "SRV-LDAP": "20.0.0.5", "SRV-CA": "20.0.0.6",
      "SRV-SIEM": "20.0.0.7", "PC-ADM-IT": "20.0.0.10", "PC-ENS": "30.0.0.10", "PC-ADM": "35.0.0.10",
      "PC-ETU1": "40.0.0.11", "PC-ETU2": "40.0.0.12", "PC-ETU3": "40.0.0.13", "PC-RECH": "48.0.0.10"}
S = 1.0  # neato -n2 : positions en points
dot = ['graph G { graph [splines=line, outputorder=edgesfirst, bgcolor="white", pad=0.3, dpi=130,'
       ' label="Université Hodan — projet GNS3 (positions et câblage identiques au fichier .gns3project)", labelloc=t, fontsize=18, fontname="Helvetica"];',
       ' node [shape=box, style="filled,rounded", fontname="Helvetica", fontsize=9, width=1.35, height=0.5, fixedsize=true];',
       ' edge [fontname="Helvetica", fontsize=7, fontcolor="#1f3864", color="#555555", labeldistance=2.2, labelangle=0];']
for d in drawings:
    m = re.search(r'<rect height="(\d+)" width="(\d+)" fill="([^"]+)".*stroke="([^"]+)"', d["svg"])
    if m:
        h, w, f, s = m.groups(); h, w = int(h), int(w)
        cx, cy = (d["x"] + w / 2) * S, -(d["y"] + h / 2) * S
        dot.append(f' "{d["drawing_id"]}" [label="", pos="{cx},{cy}!", width={w/72:.2f}, height={h/72:.2f}, fillcolor="{f}40", color="{s}", style="filled,rounded,bold"];')
for d in drawings:
    m = re.search(r'font-weight="bold">([^<]+)</text>', d["svg"])
    if m:
        dot.append(f' "{d["drawing_id"]}" [shape=plaintext, style="", fixedsize=false, label="{m.group(1)}", fontsize=11, fontcolor="#1f3864", pos="{(d["x"]+180)*S},{-(d["y"]+10)*S}!"];')
    elif "tspan" in d["svg"]:
        txt = "\\n".join(re.findall(r">([^<]+)</tspan>", d["svg"]))
        dot.append(f' "{d["drawing_id"]}" [shape=plaintext, style="", fixedsize=false, label="{txt}", fontsize=8, pos="{(d["x"]+110)*S},{-(d["y"]+14)*S}!"];')
for n in nodes:
    fc = "white" if "FG-" in n["name"] else "black"
    dot.append(f' "{n["name"]}" [label="{n["name"]}\\n{IP.get(n["name"], "")}", fillcolor="{color(n)}", fontcolor="{fc}", pos="{n["x"]*S},{-n["y"]*S}!"];')
byid = {n["node_id"]: n["name"] for n in nodes}
for lk in links:
    a, b = lk["nodes"]
    hb = "HA" if "port5" in a["label"]["text"] or "port6" in a["label"]["text"] else ""
    ta, hb_ = a["label"]["text"], b["label"]["text"]
    if byid[a["node_id"]] == "SW-COEUR" and byid[b["node_id"]] != "SW-SALLES" and not byid[b["node_id"]].startswith("FG"):
        ta, hb_ = "", f"{hb_} ↔ SW-COEUR {ta}"
    dot.append(f' "{byid[a["node_id"]]}" -- "{byid[b["node_id"]]}" [taillabel="{ta}", headlabel="{hb_}"'
               + (', color="#cc0000", penwidth=2' if hb else "") + "];")
dot.append("}")
open(os.path.join(H, "topologie_gns3.dot"), "w").write("\n".join(dot))
subprocess.run(["neato", "-n2", "-Tpng", os.path.join(H, "topologie_gns3.dot"), "-o", os.path.join(H, "topologie_gns3.png")], check=True)
print("image :", os.path.join(H, "topologie_gns3.png"))
