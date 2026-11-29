// Génère Rapport_Projet3_Universite_Hodan.docx
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell,
  WidthType, ShadingType, AlignmentType, ImageRun, PageBreak, TableOfContents,
  LevelFormat, BorderStyle, Footer, Header, PageNumber, PageOrientation,
} = require("docx");

const B = path.join(__dirname, "..");
const cmds = JSON.parse(fs.readFileSync(path.join(__dirname, "commandes.json"), "utf8"));
const NAVY = "1F3864", TEAL = "1F6F8B", GREY = "F2F2F2", HEAD = "D9E2F3";
const FONT = "Calibri", MONO = "Consolas";
const W = 9638; // largeur utile A4 portrait (marges 2 cm) en DXA
const WL = 14570; // largeur utile A4 paysage

// ---------- helpers ----------
const t = (text, o = {}) => new TextRun({ text, font: FONT, size: 22, ...o });
const P = (text, o = {}) => new Paragraph({ spacing: { after: 100 }, ...o, children: Array.isArray(text) ? text : [t(text)] });
const H1 = (s) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(s)] });
const H2 = (s) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(s)] });
const H3 = (s) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(s)] });
const bullet = (s) => new Paragraph({ numbering: { reference: "puces", level: 0 }, spacing: { after: 60 },
  children: Array.isArray(s) ? s : [t(s)] });
const brk = () => new Paragraph({ children: [new PageBreak()] });
function code(txt) {
  const lines = txt.replace(/\t/g, "    ").replace(/\s+$/, "").split("\n");
  return lines.map((l, i) => new Paragraph({
    spacing: { before: 0, after: 0, line: 228 },
    shading: { type: ShadingType.CLEAR, color: "auto", fill: GREY },
    border: i === 0 ? { top: { style: BorderStyle.SINGLE, size: 4, color: "BFBFBF", space: 2 } } :
            i === lines.length - 1 ? { bottom: { style: BorderStyle.SINGLE, size: 4, color: "BFBFBF", space: 2 } } : undefined,
    children: [new TextRun({ text: l.length ? l : " ", font: MONO, size: 15,
      color: /^\s*(#|!)/.test(l) ? "2E7D32" : "000000" })],
  }));
}
function table(head, rows, widths, opt = {}) {
  const tw = widths.reduce((a, b) => a + b, 0);
  const cell = (txt, w, isHead, fill) => new TableCell({
    width: { size: w, type: WidthType.DXA },
    shading: { type: ShadingType.CLEAR, color: "auto", fill: isHead ? NAVY : (fill || "FFFFFF") },
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
    children: String(txt).split("\n").map(l => new Paragraph({ spacing: { after: 0 },
      children: [new TextRun({ text: l, font: FONT, size: opt.size || 18, bold: isHead, color: isHead ? "FFFFFF" : "000000" })] })),
  });
  return new Table({
    width: { size: tw, type: WidthType.DXA }, columnWidths: widths,
    rows: [new TableRow({ tableHeader: true, children: head.map((h, i) => cell(h, widths[i], true)) }),
      ...rows.map((r, ri) => new TableRow({ children: r.map((c, i) =>
        cell(c, widths[i], false, opt.fillFn ? opt.fillFn(r, ri) : (ri % 2 ? "F7F9FC" : "FFFFFF"))) }))],
  });
}
const gap = () => new Paragraph({ spacing: { after: 120 }, children: [] });
function img(file, wPx) {
  const buf = fs.readFileSync(file);
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  return new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: "png", data: buf,
    transformation: { width: wPx, height: Math.round(wPx * h / w) } })] });
}

// ---------- contenu ----------
const garde = [
  new Paragraph({ spacing: { before: 1800, after: 200 }, alignment: AlignmentType.CENTER,
    children: [t("ACADÉMIE ARABE DES SCIENCES ADMINISTRATIVES, BANCAIRES ET FINANCIÈRES", { bold: true, size: 24, color: NAVY })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 600 },
    children: [t("Master 2 — Sécurité Réseau · Année 2026-2027", { size: 22, color: TEAL })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 },
    children: [t("PROJET DE GROUPE — SUJET N° 3", { bold: true, size: 32 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 },
    children: [t("Université Hodan", { bold: true, size: 52, color: NAVY })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 800 },
    children: [t("Campus BYOD, portail captif, plateforme pédagogique et examens en ligne", { size: 28, italics: true })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 },
    children: [t("Rapport technique : architecture, adressage, configuration de chaque équipement,", { size: 22 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 800 },
    children: [t("commandes de vérification et cahier de tests", { size: 22 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [t("Enseignant : Ayanleh Abdousalam", { size: 22 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [t("Équipements : FortiGate F200 · routeurs Cisco 3745 · GNS3", { size: 22, color: TEAL })] }),
  brk(),
  new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun("Sommaire")] }),
  new TableOfContents("Sommaire", { hyperlink: true, headingStyleRange: "1-2" }),
  P([t("(Dans Word : clic droit sur le sommaire > Mettre à jour les champs.)", { italics: true, size: 18, color: "7F7F7F" })]),
  brk(),
];

const s1 = [
  H1("1. Contexte et périmètre"),
  P("L’université Hodan accueille 4 000 étudiants (appareils personnels), 200 enseignants et 60 administratifs. Elle héberge Moodle, une messagerie et un système de scolarité. Pendant les examens en ligne, les salles concernées ne doivent atteindre que la plateforme d’examen. Les chercheurs ont besoin d’un VPN vers un centre de calcul partenaire, et un second campus est relié par IPsec."),
  H2("1.1 Situation existante (auditée)"),
  bullet("Un SSID unique, mot de passe affiché à l’accueil, aucun portail captif : impossible de savoir qui était connecté."),
  bullet("Moodle et la scolarité dans le même VLAN que les postes administratifs."),
  bullet("Salles d’examen sur le réseau étudiant normal."),
  bullet("Un enseignant victime d’hameçonnage : son compte a servi à modifier des notes."),
  H2("1.2 Solution retenue"),
  bullet("Sept zones isolées (VLAN 10, 20, 30, 35, 40, 45, 48) + DMZ, cluster HA de deux FortiGate F200 au campus principal, double WAN (FAI-1 et FAI-2, routeurs Cisco 3745)."),
  bullet("Portail captif adossé à l’annuaire (LDAPS) sur le VLAN étudiants, isolation client (ports protégés + règle intra-interface)."),
  bullet("Mode examen planifié (SCH_EXAMEN) appliqué au campus 1 et, depuis le siège, à la salle d’examen du campus 2."),
  bullet("Scolarité jamais publiée, accessible en TCP 8443 uniquement aux enseignants (MFA par RADIUS + TOTP) et aux administratifs identifiés."),
  bullet("VPN IPsec par certificats vers le centre de calcul (48.0.0.10/32 ↔ 10.0.60.10/32, TCP 22), VPN IPsec vers le campus 2."),
  bullet("Socle : annuaire OpenLDAP, PKI interne, SIEM (rsyslog + 8 alertes), sauvegarde automatisée, filtrage web/DNS/applicatif, IPS."),
];

const risques = [
  ["R1", "Vol de compte enseignant par hameçonnage", "7 Données / Identité", "Élevé", "Élevée", "MFA TOTP, règle 102, alerte A1"],
  ["R2", "Étudiant attaque un autre étudiant (BYOD)", "3 Réseau", "Moyen", "Élevée", "Isolation client (ports protégés + règle 101)"],
  ["R3", "Triche : accès Internet pendant un examen", "6 Application", "Élevé", "Élevée", "Règle 402 planifiée, alerte A5"],
  ["R4", "Publication accidentelle de la scolarité", "2 Périmètre", "Critique", "Moyenne", "Règles 801/802 de refus explicite"],
  ["R5", "Exploitation de Moodle/Mail publiés", "6 Application", "Élevé", "Moyenne", "VIP + profil IPS + DMZ"],
  ["R6", "Partage de compte enseignant", "7 Identité", "Moyen", "Moyenne", "Alerte SIEM A2 (2 sites < 10 min)"],
  ["R7", "Panne d’un FAI ou d’un pare-feu", "1 Physique", "Élevé", "Moyenne", "HA actif-passif + double WAN + link-monitor"],
  ["R8", "Balayage/scan depuis le Wi-Fi étudiant", "3 Réseau", "Moyen", "Élevée", "Refus journalisés + alerte A3"],
  ["R9", "Accès au centre de calcul hors recherche", "4 Hôte / VPN", "Moyen", "Faible", "Sélecteurs /32 ↔ /32 + TCP 22"],
  ["R10", "Administration du pare-feu depuis Internet", "5 Administration", "Critique", "Faible", "Admin seulement VLAN 20, trusthosts, port 4443"],
];
const s2 = [brk(), H1("2. Analyse des risques"),
  table(["N°", "Menace", "Couche", "Impact", "Probabilité", "Mesure"], risques, [600, 2700, 1450, 900, 1100, 2888])];

const s3 = [brk(), H1("3. Schémas AVANT / APRÈS"), H2("3.1 Schéma AVANT (existant)"),
  img(path.join(B, "topologie/topologie_avant.png"), 420)];
const s3b = [H2("3.2 Schéma APRÈS (cible GNS3)"), img(path.join(B, "topologie/topologie_apres.png"), 940)];

const s4 = [H1("4. Plan d’adressage"),
  H2("4.1 Internet simulé et liens WAN"),
  table(["Segment", "Réseau", "Adresses"], [
    ["WAN1 campus ↔ FAI-1 (SW-WAN1)", "193.0.0.0/26", "FAI-1 Fa0/0 .62 · FG-CAMPUS port1 .1 · VIP Moodle .2 · VIP Mail .3"],
    ["WAN2 campus ↔ FAI-2 (SW-WAN2)", "172.0.0.0/27", "FAI-2 Fa0/0 .30 · FG-CAMPUS port2 .1"],
    ["Centre de calcul ↔ FAI-1", "193.0.0.88/29", "FAI-1 Fa0/1 .94 · FG-CALCUL port1 .90"],
    ["Campus 2 ↔ FAI-2", "172.0.0.32/28", "FAI-2 Fa0/1 .46 · FG-CAMPUS2 port1 .40"],
    ["Backbone FAI-1 ↔ FAI-2", "100.64.0.0/30", "FAI-1 Fa1/0 .1 · FAI-2 Fa1/0 .2"],
    ["« Internet » / PC-EXT", "8.8.8.0/24", "FAI-1 Fa2/0 .1 · PC-EXT 8.8.8.8"],
  ], [2900, 1700, 5038]),
  P([t("Remarque : les /24 du sujet sont découpés. En /25, 172.0.0.40 et 193.0.0.90 tombaient dans les réseaux WAN du campus ; le pare-feu les croyait directement connectés et les tunnels ne montaient pas (erreur détectée par les tests).", { italics: true, size: 18 })]),
  H2("4.2 Campus principal"),
  table(["Zone", "Réseau", "Passerelle", "Équipements"], [
    ["VLAN 10 SERVEURS", "10.0.0.0/24", "10.0.0.254", "SRV-SCOL .10 (8443) · SRV-EXAM .20 (443)"],
    ["VLAN 20 IT", "20.0.0.0/24", "20.0.0.254", "SRV-LDAP+RADIUS .5 · SRV-CA .6 · SRV-SIEM .7 · PC-ADM-IT .10"],
    ["VLAN 30 ENSEIGNANTS", "30.0.0.0/24", "30.0.0.254", "PC-ENS .10 (DHCP .50–.200)"],
    ["VLAN 35 ADMINISTRATIF", "35.0.0.0/24", "35.0.0.254", "PC-ADM .10 (DHCP .50–.200)"],
    ["VLAN 40 ÉTUDIANTS", "40.0.0.0/22", "40.0.3.254", "PC-ETU1/2/3 (DHCP 40.0.0.10–40.0.3.200), portail captif"],
    ["VLAN 45 SALLES-EXAMEN", "45.0.0.0/24", "45.0.0.254", "PC-SALLE .10"],
    ["VLAN 48 RECHERCHE", "48.0.0.0/24", "48.0.0.254", "PC-RECH .10"],
    ["DMZ (port4)", "60.0.0.0/24", "60.0.0.254", "SRV-MOODLE .10 · SRV-MAIL .11"],
    ["HA heartbeat", "port5↔port5, port6↔port6", "—", "Câbles directs FG-CAMPUS-A ↔ FG-CAMPUS-B"],
  ], [2200, 1700, 1400, 4338]),
  H2("4.3 Campus 2 et centre de calcul"),
  table(["Zone", "Réseau", "Passerelle", "Équipements"], [
    ["Campus 2 VLAN 50", "10.0.50.0/24", "10.0.50.254", "PC-C2 .10"],
    ["Campus 2 VLAN 51 (salle examen)", "10.0.51.0/24", "10.0.51.254", "PC-C2-SALLE .10"],
    ["Centre de calcul", "10.0.60.0/24", "10.0.60.254", "NŒUD-CALCUL .10 · NŒUD-2 .11"],
  ], [2600, 1700, 1400, 3938]),
  H2("4.4 Tunnels IPsec"),
  table(["Tunnel", "Extrémités", "Authentification", "Sélecteurs"], [
    ["VPN_C2 / VPN_C2_B", "172.0.0.1 (WAN2) ou 193.0.0.1 (WAN1) ↔ 172.0.0.40", "Clé partagée", "0.0.0.0/0 (route-based)"],
    ["VPN_CALCUL / VPN_CALCUL_B", "193.0.0.1 ou 172.0.0.1 ↔ 193.0.0.90", "Certificats PKI Hodan + CRL", "48.0.0.10/32 ↔ 10.0.60.10/32, TCP 22"],
  ], [2100, 3300, 1900, 2338]),
];

const s5 = [brk(), H1("5. Équipements GNS3 et ports"),
  table(["Équipement", "Image GNS3", "Interfaces utilisées"], [
    ["FAI-1", "Cisco 3745 (Dynamips) + 2 × NM-1FE-TX", "Fa0/0 WAN1 · Fa0/1 calcul · Fa1/0 backbone · Fa2/0 PC-EXT"],
    ["FAI-2", "Cisco 3745 (Dynamips) + 1 × NM-1FE-TX", "Fa0/0 WAN2 · Fa0/1 campus 2 · Fa1/0 backbone"],
    ["FG-CAMPUS-A / B", "FortiGate F200 (FortiOS 7.2/7.4)", "port1 WAN1 · port2 WAN2 · port3 trunk · port4 DMZ · port5/port6 HA"],
    ["FG-CAMPUS2", "FortiGate F200", "port1 WAN · port2 trunk VLAN 50/51"],
    ["FG-CALCUL", "FortiGate F200", "port1 WAN · port2 LAN calcul"],
    ["SW-CŒUR", "Cisco IOSvL2", "Gi0/0–0/1 trunks FG · Gi0/2 trunk SW-SALLES · accès Gi0/3–Gi3/2"],
    ["SW-SALLES, SW-C2, SW-DMZ, SW-WAN1/2, SW-CALC", "Ethernet switch GNS3", "voir section 7.8"],
    ["Serveurs", "Debian 12 / Docker", "eth0"],
    ["Postes", "VPCS + VM (PC-ETU1, PC-ENS, PC-RECH, PC-EXT)", "eth0"],
  ], [2300, 3000, 4338]),
  P([t("Noms des ports FortiGate : ", { bold: true }), t("les configurations utilisent port1…port6 (FortiGate-VM dans GNS3). Sur un FortiGate 200F physique, les ports cuivre portent aussi les noms port1…port16 ; vérifier avec « get system interface physical » et, si besoin, remplacer port5/port6 par les ports dédiés HA du boîtier.")]),
];

const flux = [
  ["F1", "Étudiants → Internet", "vlan40 (GRP_ETU)", "Internet", "HTTP/HTTPS/DNS", "Oui", "Oui", "104"],
  ["F2", "Étudiants → Moodle", "vlan40 (GRP_ETU)", "SRV_MOODLE", "HTTPS 443", "Non", "Oui", "103"],
  ["F3", "Isolation client étudiants", "vlan40", "vlan40", "ALL (refus)", "—", "Oui", "101"],
  ["F4", "Étudiants → scolarité interdit", "vlan40", "SRV_SCOL", "ALL (refus)", "—", "Oui", "102"],
  ["F5", "Enseignants → scolarité (MFA)", "vlan30 (GRP_ENS)", "SRV_SCOL", "TCP 8443", "Non", "Oui", "201"],
  ["F6", "Enseignants → Moodle, Mail", "vlan30", "SRV_MOODLE, SRV_MAIL", "443, 993", "Non", "Oui", "202"],
  ["F7", "Enseignants → Internet", "vlan30", "Internet", "HTTP/HTTPS/DNS", "Oui", "Oui", "203"],
  ["F8", "Administratifs → scolarité", "vlan35 (GRP_ADM)", "SRV_SCOL", "TCP 8443", "Non", "Oui", "301"],
  ["F9", "Administratifs → Moodle, Mail", "vlan35", "SRV_MOODLE, SRV_MAIL", "443, 993", "Non", "Oui", "302"],
  ["F10", "Administratifs → Internet", "vlan35", "Internet", "HTTP/HTTPS/DNS", "Oui", "Oui", "303"],
  ["F11", "Salles → plateforme d’examen", "vlan45, salle C2", "SRV_EXAM", "HTTPS 443", "Non", "Oui", "401"],
  ["F12", "Mode examen : tout le reste refusé", "vlan45, salle C2", "any (SCH_EXAMEN)", "ALL (refus)", "—", "Oui", "402"],
  ["F13", "Salles hors examen → Moodle", "vlan45, salle C2", "SRV_MOODLE", "HTTPS 443", "Non", "Oui", "403"],
  ["F14", "Salles hors examen → Internet", "vlan45, salle C2", "Internet", "HTTP/HTTPS/DNS", "Oui", "Oui", "404"],
  ["F15", "Recherche → centre de calcul", "PC_RECH 48.0.0.10", "10.0.60.10/32", "TCP 22", "Non", "Oui", "501"],
  ["F16", "Recherche → Internet", "vlan48", "Internet", "HTTP/HTTPS/DNS", "Oui", "Oui", "502"],
  ["F17", "Campus 2 → Moodle", "VPN_C2 (10.0.50.0/24)", "SRV_MOODLE", "HTTPS 443", "Non", "Oui", "601"],
  ["F18", "Enseignants campus 2 → scolarité", "VPN_C2 (GRP_ENS)", "SRV_SCOL", "TCP 8443", "Non", "Oui", "602"],
  ["F19", "FG-CAMPUS2 → SIEM, annuaire", "VPN_C2", "SRV_SIEM, SRV_LDAP", "514/udp, 636, 1812", "Non", "Oui", "603"],
  ["F20", "Moodle/Mail → annuaire", "DMZ", "SRV_LDAP", "LDAPS 636", "Non", "Oui", "701"],
  ["F21", "Serveurs → SIEM", "DMZ, vlan10", "SRV_SIEM", "SYSLOG 514/udp", "Non", "Oui", "702"],
  ["F22", "Serveurs → mises à jour", "DMZ, vlan10, vlan20", "Internet", "HTTP/HTTPS/DNS/NTP", "Oui", "Oui", "703"],
  ["F23", "Poste IT → administration serveurs", "PC_ADM_IT", "Serveurs internes", "SSH, 443, 8443", "Non", "Oui", "704"],
  ["F24", "8443 jamais joignable d’Internet", "Internet", "VIP, SRV_SCOL", "TCP 8443 (refus)", "—", "Oui", "801"],
  ["F25", "Scolarité jamais publiée", "Internet", "SRV_SCOL", "ALL (refus)", "—", "Oui", "802"],
  ["F26", "Publication Moodle (IPS)", "Internet", "VIP_MOODLE 193.0.0.2", "HTTPS 443", "VIP", "Oui", "803"],
  ["F27", "Publication Mail (IPS)", "Internet", "VIP_MAIL 193.0.0.3", "443, 993", "VIP", "Oui", "804"],
  ["F28", "Tout le reste", "any", "any", "ALL", "—", "Oui", "refus implicite"],
];
const s6 = [brk(), H1("6. Matrice des flux et base de règles"),
  P("Chaque règle FortiGate est issue d’une ligne de la matrice. Il n’existe aucune règle « all → all » ; le refus implicite est journalisé (fwpolicy-implicit-log)."),
  table(["N°", "Besoin métier", "Source", "Destination", "Service", "NAT", "Journal", "Règle"], flux,
    [550, 2350, 1500, 1500, 1350, 550, 650, 1188], { size: 16,
      fillFn: (r) => /refus/.test(r[4]) ? "FCE4E4" : null })];

// ---------- commandes par équipement ----------
const s7 = [brk(), H1("7. Configuration et commandes de chaque équipement"),
  P("Chaque équipement a sa propre section : d’abord les commandes de configuration (à coller dans la console, dans l’ordre), puis les commandes de vérification. Les mêmes contenus existent en fichiers séparés dans le dossier « commandes/ »."),
  P([t("Ordre de mise en place : ", { bold: true }), t("1) câblage, FAI-1, FAI-2, switchs ; 2) SRV-CA (PKI) ; 3) SRV-LDAP, RADIUS, SIEM ; 4) FG-CAMPUS-A (HA en dernier) puis FG-CAMPUS-B ; 5) FG-CAMPUS2, FG-CALCUL ; 6) serveurs métier et postes.")]),
];
cmds.forEach((d, i) => {
  if (i > 0) s7.push(brk());
  s7.push(H2(`7.${i + 1} ${d.titre}`));
  s7.push(H3("Configuration"));
  s7.push(...code(d.config));
  if (d.verif) { s7.push(gap(), H3("Commandes de vérification")); s7.push(...code(d.verif)); }
});

// ---------- tests ----------
const res = fs.readFileSync(path.join(B, "preuves/resultats_tests.txt"), "utf8").split("\n");
const rows = []; let section = "";
for (const l of res) {
  const s = l.match(/^=== (.*) ===$/); if (s) { section = s[1]; continue; }
  const m = l.match(/^(\S+)\s+(PASS|FAIL)\s+attendu=(\S+)\s+obtenu=(\S+)\s+(.*)$/);
  if (m) rows.push([m[1], section.split(" ")[0].replace(".", ""), m[5].trim(), m[3], m[4], m[2]]);
}
const total = res.find(l => l.startsWith("TOTAL")) || "";
const s8 = [brk(), H1("8. Cahier de tests"),
  P("Les tests ont été rejoués automatiquement dans un labo de validation où chaque équipement est un espace réseau Linux : mêmes adresses, même base de règles (mêmes numéros), IPsec strongSwan réel (clé partagée et certificats avec CRL), OpenLDAP et FreeRADIUS réels avec les fichiers livrés, SIEM rsyslog avec les alertes livrées. Les FortiGate eux-mêmes n’y tournent pas : leur base de règles est traduite."),
  P([t(`Résultat : ${total.replace("TOTAL : ", "")}`, { bold: true, color: "2E7D32" })]),
  table(["Test", "Sect.", "Description", "Attendu", "Obtenu", "Verdict"], rows, [650, 550, 5738, 900, 900, 900],
    { size: 16, fillFn: (r) => r[5] === "PASS" ? "E8F5E9" : "FCE4E4" }),
  P([t("Sections : A portail captif et isolation · B filtrage DNS · C MFA enseignants · D administratif · E mode examen · F publication · G VPN recherche · H campus 2 · I administration · J annuaire · K double WAN · L exclusion · M priorité examen · N incident · O SIEM · P PKI.", { size: 18, italics: true })]),
];

const inc = fs.readFileSync(path.join(B, "preuves/journal_incident.txt"), "utf8")
  .split("\n").map(l => l.replace(/^(\S+ \S+ )/, "").replace(/devid="[^"]*" vd="root" /, "")).join("\n");
const s9 = [brk(), H1("9. Scénario d’incident rejoué"),
  H2("9.1 Déroulé"),
  bullet("Un étudiant (PC-ETU2, 40.0.0.12) a obtenu par hameçonnage le mot de passe de l’enseignant prof1."),
  bullet("Il se connecte au portail captif du Wi-Fi étudiant avec le compte prof1 : refus (prof1 n’appartient pas à GRP_ETU), journalisé, alerte A1."),
  bullet("Authentifié avec son propre compte, il tente SRV-SCOL:8443 : refus par la règle 102 ETU_vers_SCOL_REFUS. Même depuis le VLAN enseignants, le mot de passe seul ne suffit pas : le code TOTP est exigé (tests T17 et T18)."),
  bullet("Depuis une salle en mode examen, il tente Internet et Moodle : refus par la règle 402 SALLES_MODE_EXAMEN_REFUS."),
  H2("9.2 Lignes de journal (SIEM)"),
  ...code(inc),
  H2("9.3 Ce que les journaux ne montrent pas"),
  bullet("La façon dont le mot de passe a été volé (courriel d’hameçonnage) : à rechercher dans les journaux de SRV-MAIL."),
  bullet("Une tentative faite depuis l’extérieur avec le mot de passe seul échoue au RADIUS : la ligne « hodan-radius action=reject » est dans annuaire.log, pas dans le journal FortiGate."),
];

const al = fs.readFileSync(path.join(B, "preuves/alertes_siem.txt"), "utf8").trim().split("\n").map(l => {
  const m = l.match(/^ALERTE (\S+ \S+) (\S+) (.*)$/); return m ? [m[2], m[1], m[3]] : null; }).filter(Boolean);
const s10 = [brk(), H1("10. Alertes SIEM"),
  table(["Alerte", "Horodatage", "Message"], al, [3000, 1700, 4938], { size: 16 }),
  P([t("A1 à A3 sont déclenchées par des actions réelles du labo ; A4 à A8 (dépendant de l’heure ou du volume) par le rejeu de journaux horodatés.", { italics: true, size: 18 })]),
];

const s11 = [brk(), H1("11. Erreurs corrigées et points à valider dans GNS3"),
  H2("11.1 Erreurs trouvées par les tests et corrigées"),
  bullet("Adressage WAN : chevauchement des /25 avec les sites distants → 193.0.0.0/26 et 172.0.0.0/27."),
  bullet("rsyslog : modèle utilisé avant sa définition ; le champ date= des journaux FortiGate était perdu → %rawmsg-after-pri%."),
  bullet("PKI : ordre du DN inversé (identités IPsec non reconnues) et CRL sans authorityKeyIdentifier (révocation non vérifiable)."),
  H2("11.2 Non testé dans le labo (à valider sur la maquette)"),
  bullet("Syntaxe FortiOS exécutée sur un vrai FortiGate F200 : vérifier « set timezone ? », « set proposal ? » (licence d’évaluation = chiffrement faible), identifiants de catégories (« set category ? »)."),
  bullet("Bascule HA, synchronisation des sessions et des tunnels."),
  bullet("Page réelle du portail captif, IPS, filtrage web par catégories FortiGuard (licence nécessaire)."),
  bullet("Tunnels de secours VPN_C2_B et VPN_CALCUL_B ; « switchport protected » sur IOSvL2."),
  bullet("Scripts d’exclusion, de sauvegarde et de mode examen contre l’API ou le SSH d’un vrai FortiGate."),
  P([t("Rappel des consignes : le dossier d’architecture L1 doit présenter la configuration en tableaux de valeurs ; la section 7 (commandes) est un document de travail pour la maquette.", { italics: true, size: 18 })]),
];

// ---------- document ----------
const footer = new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [
  new TextRun({ text: "Projet 3 — Université Hodan · page ", font: FONT, size: 16, color: "7F7F7F" }),
  new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16, color: "7F7F7F" })] })] });
const portrait = { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } };
const landscape = { page: { size: { width: 11906, height: 16838, orientation: PageOrientation.LANDSCAPE },
  margin: { top: 1000, bottom: 1000, left: 1134, right: 1134 } } };
const hs = (size, color, before, after) => ({ run: { font: FONT, size, bold: true, color },
  paragraph: { spacing: { before, after }, keepNext: true, keepLines: true } });

const doc = new Document({
  creator: "Groupe projet 3", title: "Projet 3 — Université Hodan",
  styles: {
    default: { document: { run: { font: FONT, size: 22 } },
      heading1: hs(32, NAVY, 240, 160), heading2: hs(26, TEAL, 240, 120), heading3: hs(22, "404040", 160, 80) },
  },
  features: { updateFields: true },
  numbering: { config: [{ reference: "puces", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•",
    alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] }] },
  sections: [
    { properties: portrait, footers: { default: footer }, children: [...garde, ...s1, ...s2, ...s3] },
    { properties: landscape, footers: { default: footer }, children: s3b },
    { properties: portrait, footers: { default: footer }, children: [...s4, ...s5, ...s6, ...s7, ...s8, ...s9, ...s10, ...s11] },
  ],
});
Packer.toBuffer(doc).then(b => {
  const out = path.join(B, "rapport", "Rapport_Projet3_Universite_Hodan.docx");
  fs.writeFileSync(out, b); console.log("écrit :", out, b.length, "octets");
});
