// Rapport professionnel — Projet 3 Université Hodan
// Usage : node build_rapport.js [pages.json]   (pages.json = numéros de page calculés à la passe 1)
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, ShadingType,
  AlignmentType, ImageRun, PageBreak, LevelFormat, BorderStyle, Footer, Header, PageNumber, PageOrientation,
  Bookmark, InternalHyperlink, PositionalTab, PositionalTabAlignment, PositionalTabRelativeTo, PositionalTabLeader,
  TabStopType, VerticalAlign, TableLayoutType,
} = require("docx");

const B = path.join(__dirname, "..");
const PAGES = process.argv[2] && fs.existsSync(process.argv[2]) ? JSON.parse(fs.readFileSync(process.argv[2], "utf8")) : {};
const cmds = JSON.parse(fs.readFileSync(path.join(__dirname, "commandes.json"), "utf8"));
const NAVY = "1F3864", TEAL = "1F6F8B", GREY = "F3F4F6", LINE = "BFC7D1";
const FONT = "Calibri", MONO = "Consolas";
const W = 9354;   // largeur utile A4 portrait, marges 2,5 / 2 cm

// ---------------- registres : titres, figures, tableaux ----------------
const toc = [], figs = [], tabs = [];
let hid = 0, nFig = 0, nTab = 0;
const t = (text, o = {}) => new TextRun({ text, font: FONT, size: 22, ...o });
function P(content, o = {}) {
  return new Paragraph({ spacing: { after: 120, line: 276 }, alignment: AlignmentType.JUSTIFIED, ...o,
    children: typeof content === "string" ? [t(content)] : content });
}
function heading(level, text) {
  const id = `h${++hid}`;
  toc.push({ level, text, id });
  const lv = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3][level - 1];
  return new Paragraph({ heading: lv, children: [new Bookmark({ id, children: [new TextRun(text)] })],
    ...(level === 1 ? { pageBreakBefore: true } : {}) });
}
const H1 = (s) => heading(1, s), H2 = (s) => heading(2, s), H3 = (s) => heading(3, s);
const bullet = (c) => new Paragraph({ numbering: { reference: "puces", level: 0 }, spacing: { after: 60, line: 264 },
  children: typeof c === "string" ? [t(c)] : c });
let numInst = 1;
const num = (c, inst = numInst) => new Paragraph({ numbering: { reference: "numeros", level: 0, instance: inst }, spacing: { after: 60, line: 264 },
  children: typeof c === "string" ? [t(c)] : c });
const brk = () => new Paragraph({ children: [new PageBreak()] });
const gap = (n = 120) => new Paragraph({ spacing: { after: n }, children: [] });
const cite = (...n) => t(` [${n.join(", ")}]`, { color: TEAL });

function caption(kind, text) {
  const isFig = kind === "Figure";
  const n = isFig ? ++nFig : ++nTab;
  const id = `${isFig ? "f" : "t"}${n}`;
  (isFig ? figs : tabs).push({ text: `${kind} ${n} — ${text}`, id });
  return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 200 }, keepLines: true,
    children: [new Bookmark({ id, children: [t(`${kind} ${n} — `, { bold: true, size: 18, color: NAVY }), t(text, { italics: true, size: 18, color: "404040" })] })] });
}
function img(file, wPx) {
  const buf = fs.readFileSync(file);
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  return new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 0 },
    children: [new ImageRun({ type: "png", data: buf, transformation: { width: wPx, height: Math.round(wPx * h / w) } })] });
}
function table(head, rows, widths, opt = {}) {
  const tw = widths.reduce((a, b) => a + b, 0);
  const brd = { style: BorderStyle.SINGLE, size: 4, color: LINE };
  const cell = (txt, w, isHead, fill, bold) => new TableCell({
    width: { size: w, type: WidthType.DXA }, verticalAlign: VerticalAlign.CENTER,
    borders: { top: brd, left: brd, bottom: brd, right: brd },
    shading: { type: ShadingType.CLEAR, color: "auto", fill: isHead ? NAVY : (fill || "FFFFFF") },
    margins: { top: 50, bottom: 50, left: 90, right: 90 },
    children: String(txt).split("\n").map(l => new Paragraph({ spacing: { after: 0 }, keepNext: isHead,
      children: [new TextRun({ text: l, font: FONT, size: opt.size || 18, bold: isHead || bold, color: isHead ? "FFFFFF" : "1A1A1A" })] })),
  });
  return new Table({
    width: { size: tw, type: WidthType.DXA }, columnWidths: widths, layout: TableLayoutType.FIXED,
    alignment: AlignmentType.CENTER,
    rows: [new TableRow({ tableHeader: true, cantSplit: true, children: head.map((h, i) => cell(h, widths[i], true)) }),
      ...rows.map((r, ri) => new TableRow({ cantSplit: true, children: r.map((c, i) =>
        cell(c, widths[i], false, opt.fillFn ? opt.fillFn(r, ri) : (ri % 2 ? "F5F8FC" : "FFFFFF"), opt.boldFirst && i === 0)) }))],
  });
}
const kv = (rows, w1 = 3000) => table(["Paramètre", "Valeur retenue"], rows, [w1, W - w1], { boldFirst: true });
function code(txt) {
  const lines = txt.replace(/\t/g, "    ").replace(/\s+$/, "").split("\n");
  return lines.map((l, i) => new Paragraph({
    spacing: { before: 0, after: 0, line: 220 }, shading: { type: ShadingType.CLEAR, color: "auto", fill: GREY },
    border: { left: { style: BorderStyle.SINGLE, size: 18, color: TEAL, space: 6 } },
    children: [new TextRun({ text: l.length ? l : " ", font: MONO, size: 15, color: /^\s*(#|!)/.test(l) ? "2E7D32" : "111111" })],
  }));
}
function encadre(title, lines, color = TEAL, fill = "EEF5FA") {
  const brd = { style: BorderStyle.SINGLE, size: 6, color };
  return new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [W], rows: [new TableRow({ children: [new TableCell({
    width: { size: W, type: WidthType.DXA }, shading: { type: ShadingType.CLEAR, color: "auto", fill },
    borders: { top: brd, left: { style: BorderStyle.SINGLE, size: 30, color }, bottom: brd, right: brd },
    margins: { top: 100, bottom: 100, left: 180, right: 180 },
    children: [new Paragraph({ spacing: { after: 80 }, children: [t(title, { bold: true, color })] }),
      ...lines.map(l => new Paragraph({ spacing: { after: 40 }, children: typeof l === "string" ? [t(l, { size: 20 })] : l }))] })] })] });
}
function tocLine(text, id, level, page) {
  return new Paragraph({ spacing: { after: level === 1 ? 60 : 20, before: level === 1 ? 100 : 0 }, indent: { left: (level - 1) * 400 },
    tabStops: [{ type: TabStopType.RIGHT, position: W, leader: "dot" }],
    children: [new InternalHyperlink({ anchor: id, children: [
      new TextRun({ text, font: FONT, size: level === 1 ? 22 : 20, bold: level === 1, color: level === 1 ? NAVY : "262626" }),
      new TextRun({ text: `\t${page ?? ""}`, font: FONT, size: level === 1 ? 22 : 20, bold: level === 1, color: level === 1 ? NAVY : "262626" })] })] });
}

// =====================================================================
// PAGE DE GARDE
// =====================================================================
const band = (fill, h) => new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [W], rows: [new TableRow({
  height: { value: h, rule: "exact" }, children: [new TableCell({ width: { size: W, type: WidthType.DXA },
    shading: { type: ShadingType.CLEAR, color: "auto", fill }, borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
    children: [new Paragraph({ children: [] })] })] })] });
const membres = table(["Rôle dans le groupe", "Nom et prénom"], [
  ["Chef de projet / rédacteur", ""], ["Architecte sécurité", ""], ["Intégrateur pare-feu", ""],
  ["Intégrateur systèmes", ""], ["Responsable tests et incident", ""]], [4400, 4954], { boldFirst: true, size: 20 });
const garde = [
  band(NAVY, 220), band(TEAL, 60),
  new Paragraph({ spacing: { before: 500, after: 60 }, alignment: AlignmentType.CENTER,
    children: [t("ACADÉMIE ARABE DES SCIENCES ADMINISTRATIVES, BANCAIRES ET FINANCIÈRES", { bold: true, size: 22, color: NAVY })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 }, children: [t("The Arab Academy for Management, Banking and Financial Sciences — Djibouti", { italics: true, size: 18, color: "595959" })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 700 }, children: [t("Master 2 Sécurité Réseau · Année universitaire 2026-2027", { size: 22, color: TEAL })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [t("PROJET DE GROUPE — SUJET N° 3", { bold: true, size: 26, color: "404040" })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [t("Université Hodan", { bold: true, size: 60, color: NAVY })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: TEAL, space: 8 } },
    children: [t("Campus BYOD, portail captif, plateforme pédagogique et examens en ligne", { size: 28, italics: true, color: "262626" })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 200, after: 700 }, children: [t("Dossier d’architecture, de mise en œuvre et de validation", { size: 26, bold: true, color: TEAL })] }),
  membres, gap(300),
  table(["Enseignant", "Équipements", "Version", "Date"], [["Ayanleh Abdousalam", "FortiGate F200 · Cisco 3745 · GNS3", "1.0", "Novembre 2026"]],
    [2600, 3554, 1000, 2200], { size: 18 }),
];

// =====================================================================
// FICHE DOCUMENTAIRE
// =====================================================================
const fiche = [
  new Paragraph({ pageBreakBefore: true, spacing: { after: 200 }, children: [t("Fiche documentaire", { bold: true, size: 32, color: NAVY })] }),
  table(["Rubrique", "Information"], [
    ["Titre", "Université Hodan — Dossier d’architecture, de mise en œuvre et de validation"],
    ["Projet", "Projet de groupe n° 3 — M2 Sécurité Réseau"], ["Client (fictif)", "Université Hodan, Djibouti"],
    ["Environnement", "Maquette GNS3 : FortiGate F200, routeurs Cisco 3745, IOSvL2, VM Debian, VPCS"],
    ["Livrables couverts", "L1 (dossier), L2 (configurations), L3 (cahier de tests), L4 (incident)"],
    ["Classification", "Diffusion restreinte — usage pédagogique"]], [2600, 6754], { boldFirst: true }),
  gap(300), new Paragraph({ spacing: { after: 120 }, children: [t("Historique des versions", { bold: true, size: 26, color: NAVY })] }),
  table(["Version", "Date", "Auteur", "Modifications"], [
    ["0.1", "Semaine 1", "Architecte sécurité", "Analyse des risques, schémas, adressage, matrice des flux"],
    ["0.5", "Semaine 2", "Intégrateur pare-feu", "Configuration des VLAN, DMZ, VIP, portail captif"],
    ["0.8", "Semaine 3", "Intégrateur systèmes", "HA, double WAN, VPN, annuaire, PKI, SIEM"],
    ["1.0", "Semaine 4", "Chef de projet", "Validation (79 tests), incident, version finale"]], [1100, 1500, 2300, 4454]),
  gap(300), new Paragraph({ spacing: { after: 120 }, children: [t("Liste de diffusion", { bold: true, size: 26, color: NAVY })] }),
  table(["Destinataire", "Rôle", "Action"], [["Ayanleh Abdousalam", "Enseignant", "Évaluation"],
    ["Groupe auditeur (tirage au sort)", "Audit croisé (L4 bis)", "Revue"], ["Membres du groupe", "Auteurs", "Rédaction"]], [3600, 3000, 2754]),
];

// =====================================================================
// CORPS
// =====================================================================
const body = [];
const add = (...x) => body.push(...x);

// ---------- Résumé ----------
add(H1("Résumé exécutif"),
  P("L’université Hodan accueille 4 000 étudiants équipés de leurs propres appareils, 200 enseignants et 60 administratifs. Son réseau actuel repose sur un réseau Wi-Fi unique dont le mot de passe est affiché à l’accueil, sans portail captif ni cloisonnement : les serveurs de scolarité côtoient les postes administratifs et les salles d’examen sont sur le réseau étudiant. Un enseignant victime d’hameçonnage a vu son compte utilisé pour modifier des notes."),
  P("Ce dossier présente l’architecture cible construite dans GNS3, les équipements utilisés, le plan d’adressage, la politique de filtrage issue d’une matrice des flux, la mise en œuvre de chaque exigence et la preuve de son bon fonctionnement. Les points clés sont les suivants :"),
  bullet("sept zones cloisonnées et une DMZ, protégées par un cluster de deux FortiGate F200 en haute disponibilité, raccordé à deux fournisseurs d’accès (routeurs Cisco 3745) ;"),
  bullet("portail captif adossé à l’annuaire pour les étudiants, avec isolation entre postes et exclusion d’un étudiant en moins de cinq minutes ;"),
  bullet("mode examen planifié : pendant un examen, les salles du campus principal et du campus 2 n’atteignent que la plateforme d’examen ;"),
  bullet("scolarité jamais publiée sur Internet, accessible uniquement aux administratifs identifiés et aux enseignants avec authentification à deux facteurs ;"),
  bullet("VPN IPsec par certificats vers le centre de calcul partenaire, limité à un poste, une adresse et un port ;"),
  bullet("socle commun : annuaire OpenLDAP, PKI interne, SIEM avec huit règles d’alerte, sauvegarde automatisée, filtrage web, DNS, applicatif et IPS."),
  gap(60),
  encadre("Résultat de la validation", [
    "79 tests automatisés rejoués sur un laboratoire reproduisant la maquette : 79 réussis, 0 échec.",
    "Le scénario d’attaque imposé (compte enseignant volé, contournement du mode examen) échoue à chaque étape et chaque tentative est journalisée ; l’alerte « compte enseignant depuis le VLAN étudiants » est levée.",
    "Trois erreurs de conception ont été détectées par les tests puis corrigées (adressage WAN, collecte syslog, PKI)."], "2E7D32", "EEF7EE"));

// ---------- 1. Introduction ----------
add(H1("1. Introduction"),
  H2("1.1 Contexte"),
  P([t("L’université héberge une plateforme pédagogique (Moodle), une messagerie et un système de scolarité. Pendant les examens en ligne, les salles concernées ne doivent atteindre que la plateforme d’examen. Les chercheurs ont besoin d’un accès VPN vers un centre de calcul partenaire et un second campus doit être relié au site principal. Le projet s’inscrit dans le cadre du cours de sécurité réseau et de ses consignes communes"), cite(1, 2), t(".")]),
  H2("1.2 Objectifs"),
  num("Concevoir une architecture cloisonnée selon le principe de défense en profondeur."),
  num("Construire et configurer cette architecture dans GNS3 avec des FortiGate."),
  num("Traduire chaque besoin métier en flux, puis en règle de pare-feu journalisée."),
  num("Démontrer, par des tests reproductibles, que les flux autorisés passent et que les flux interdits sont refusés et journalisés."),
  num("Rejouer l’attaque imposée et prouver qu’elle est bloquée."),
  H2("1.3 Périmètre"),
  P("Le périmètre couvre trois sites : le campus principal (cluster HA, sept VLAN, DMZ), le campus 2 relié par IPsec et le centre de calcul partenaire. L’Internet est simulé par deux routeurs de fournisseurs d’accès et un poste externe."),
  H2("1.4 Démarche"),
  P([t("La démarche suit la méthode du cours : la matrice des flux est la seule source de vérité ; aucune règle n’est écrite avant le besoin métier correspondant. Les recommandations de l’ANSSI et du NIST sur la politique de filtrage ont servi de référence"), cite(13, 14), t(".")]),
  table(["Semaine", "Travaux réalisés"], [
    ["S1", "Analyse des risques, schémas AVANT / APRÈS, plan d’adressage, matrice des flux, comptes de l’annuaire"],
    ["S2", "VLAN, portail captif, DMZ, VIP, filtrage, administration durcie"],
    ["S3", "HA, double WAN, campus 2, VPN recherche, mode examen planifié, MFA, SIEM et alertes, incident"],
    ["S4", "Priorité examen, exclusion rapide, partage de compte, tests, audit croisé, dossier"]], [1300, 8054]),
  caption("Tableau", "Planning du projet"));

// ---------- 2. Existant et risques ----------
add(H1("2. Analyse de l’existant et des risques"),
  H2("2.1 Situation existante"),
  img(path.join(B, "topologie/topologie_avant.png"), 430), caption("Figure", "Schéma de l’existant (AVANT)"),
  table(["Constat", "Conséquence"], [
    ["Un seul SSID, mot de passe affiché à l’accueil", "N’importe qui se connecte ; aucune traçabilité"],
    ["Moodle et scolarité dans le VLAN administratif", "Un poste compromis atteint directement les notes"],
    ["Pas de portail captif", "Impossible de savoir qui était connecté"],
    ["Salles d’examen sur le réseau étudiant", "Triche possible pendant les examens"],
    ["Compte enseignant volé par hameçonnage", "Modification frauduleuse de notes"]], [4300, 5054], { boldFirst: true }),
  caption("Tableau", "Constats de l’audit de l’existant"),
  H2("2.2 Analyse des risques"),
  P("Chaque menace est rattachée à une couche de la défense en profondeur, évaluée en impact et en probabilité, puis associée à la mesure qui la traite."),
  table(["N°", "Menace", "Couche", "Impact", "Prob.", "Mesure retenue"], [
    ["R1", "Vol de compte enseignant par hameçonnage", "Identité", "Élevé", "Élevée", "MFA TOTP, règle 102, alerte A1"],
    ["R2", "Attaque d’un étudiant par un autre (BYOD)", "Réseau", "Moyen", "Élevée", "Isolation client, règle 101"],
    ["R3", "Accès Internet pendant un examen", "Application", "Élevé", "Élevée", "Règle 402 planifiée, alerte A5"],
    ["R4", "Publication accidentelle de la scolarité", "Périmètre", "Critique", "Moyenne", "Règles 801 et 802"],
    ["R5", "Exploitation de Moodle ou du mail publiés", "Application", "Élevé", "Moyenne", "VIP, DMZ, profil IPS"],
    ["R6", "Partage d’un compte enseignant", "Identité", "Moyen", "Moyenne", "Alerte SIEM A2"],
    ["R7", "Panne d’un FAI ou d’un pare-feu", "Physique", "Élevé", "Moyenne", "HA actif-passif, double WAN"],
    ["R8", "Balayage depuis le Wi-Fi étudiant", "Réseau", "Moyen", "Élevée", "Refus journalisés, alerte A3"],
    ["R9", "Accès au centre de calcul hors recherche", "VPN", "Moyen", "Faible", "Sélecteurs /32, TCP 22"],
    ["R10", "Administration du pare-feu depuis Internet", "Administration", "Critique", "Faible", "Admin depuis VLAN 20 seulement"]],
    [560, 2900, 1250, 900, 900, 2844], { size: 17, fillFn: (r) => r[3] === "Critique" ? "FDECEA" : null }),
  caption("Tableau", "Analyse des risques"));

// ---------- 3. Équipements ----------
const eq = [
  ["FortiGate F200", "fortigate_f200", 600, "Pare-feu nouvelle génération de Fortinet (FortiOS 7.2/7.4). Quatre boîtiers : FG-CAMPUS-A et FG-CAMPUS-B en cluster HA actif-passif au campus principal, FG-CAMPUS2 au second campus et FG-CALCUL au centre de calcul. Dans GNS3, il s’exécute sous forme de FortiGate-VM (image KVM).", 16,
    [["Quantité", "4"], ["Image GNS3", "FortiGate-VM KVM (qcow2), FortiOS 7.2"], ["Ressources", "1 vCPU, 2 Go de RAM par boîtier"], ["Interfaces utilisées", "port1 WAN1 · port2 WAN2 · port3 trunk · port4 DMZ · port5/port6 HA"], ["Fonctions", "Filtrage, NAT/VIP, IPsec, portail captif, filtrage web/DNS, IPS, shaping, HA"]]],
  ["Routeur Cisco 3745", "cisco_3745", 560, "Routeur multiservices modulaire. Deux routeurs jouent le rôle des fournisseurs d’accès FAI-1 et FAI-2 ; ils relient les sites et simulent Internet. Deux modules NM-1FE-TX ajoutent les interfaces nécessaires.", 15,
    [["Quantité", "2 (FAI-1, FAI-2)"], ["Image GNS3", "Dynamips c3745, IOS 12.4 (adventerprisek9)"], ["Ressources", "256 Mo de RAM"], ["Modules", "GT96100-FE intégré (Fa0/0, Fa0/1) · NM-1FE-TX en slot 1 et 2"], ["Rôle", "Accès Internet double, routage inter-sites, Null0 pour les réseaux privés"]]],
  ["Commutateur cœur Cisco IOSvL2", "switch_iosvl2", 600, "Commutateur de niveau 2 virtuel de Cisco. SW-CŒUR distribue les sept VLAN du campus principal ; ses ports étudiants sont protégés (isolation client).", 15,
    [["Quantité", "1 (SW-CŒUR)"], ["Image GNS3", "IOSvL2 (vios_l2)"], ["Ressources", "768 Mo de RAM, 16 ports Gi0/0 à Gi3/3"], ["Fonctions", "VLAN 802.1Q, trunks, switchport protected, BPDU guard"]]],
  ["Commutateur Ethernet GNS3", "switch_gns3", 460, "Commutateur intégré à GNS3, configuré par tableau de ports (access ou dot1q). Il sert aux segments simples : WAN, DMZ, salles, campus 2 et centre de calcul.", 15,
    [["Quantité", "6 (SW-WAN1, SW-WAN2, SW-DMZ, SW-SALLES, SW-C2, SW-CALC)"], ["Ressources", "Négligeables"], ["Configuration", "Ports access ou dot1q, VLAN natif 1"]]],
  ["Serveurs Debian", "serveur_debian", 460, "Machines virtuelles Debian 12 hébergeant les services métier (Moodle, messagerie, scolarité, examen) et le socle (annuaire et RADIUS, autorité de certification, SIEM).", 15,
    [["Quantité", "7 serveurs + 2 nœuds de calcul"], ["Image GNS3", "Debian 12 (qcow2) ou conteneur Docker"], ["Ressources", "512 Mo à 2 Go selon le rôle"], ["Logiciels", "nginx, OpenLDAP, FreeRADIUS, OpenSSL, rsyslog, OpenSSH"]]],
  ["Postes de travail (VM)", "poste_vm", 330, "Machines virtuelles légères avec navigateur, utilisées là où il faut une page web : portail captif étudiant (PC-ETU1), authentification enseignant (PC-ENS), client SSH de recherche (PC-RECH) et poste externe (PC-EXT).", 15,
    [["Quantité", "4"], ["Image GNS3", "Debian ou Alpine avec navigateur"], ["Ressources", "512 Mo à 1 Go"]]],
  ["Postes VPCS", "vpcs", 380, "Postes virtuels très légers de GNS3 (ping, DHCP, traceroute). Ils représentent les autres utilisateurs : étudiants, administratifs, salle d’examen et campus 2.", 15,
    [["Quantité", "7"], ["Ressources", "Aucune ressource notable"], ["Configuration", "Adresse IP préchargée dans le projet (startup.vpc)"]]],
];
add(H1("3. Équipements utilisés"),
  P([t("La maquette respecte le minimum imposé par les consignes communes : trois FortiGate dont un cluster HA, trois sites, deux liens WAN au site principal, huit zones de sécurité, un annuaire central et un SIEM"), cite(2), t(". Les illustrations ci-dessous représentent chaque type d’équipement et les ports utilisés dans le projet.")]));
eq.forEach(([titre, imgf, wpx, desc, , rows]) => {
  add(H2(`3.${eq.findIndex(e => e[0] === titre) + 1} ${titre}`), P(desc),
    img(path.join(__dirname, "images", imgf + ".png"), wpx), caption("Figure", titre),
    kv(rows, 2600), caption("Tableau", `Caractéristiques — ${titre}`));
});
add(H2("3.8 Logiciels et bilan des ressources"),
  table(["Logiciel", "Version", "Rôle"], [
    ["GNS3", "2.2", "Émulation de la maquette"], ["FortiOS", "7.2 / 7.4", "Système des FortiGate"],
    ["Cisco IOS", "12.4 (c3745), IOSvL2 15.2", "Routeurs FAI, commutateur cœur"], ["OpenLDAP", "2.6", "Annuaire central"],
    ["FreeRADIUS", "3.2", "Authentification à deux facteurs"], ["OpenSSL", "3.x", "Autorité de certification"],
    ["rsyslog", "8.x", "Collecte des journaux (SIEM)"], ["strongSwan", "5.9", "Validation IPsec dans le laboratoire"]], [2500, 2500, 4354]),
  caption("Tableau", "Logiciels utilisés"),
  table(["Élément", "Nombre", "RAM unitaire", "RAM totale"], [
    ["FortiGate F200 (VM)", "4", "2 Go", "8 Go"], ["Cisco 3745", "2", "256 Mo", "0,5 Go"], ["IOSvL2", "1", "768 Mo", "0,75 Go"],
    ["Serveurs Debian", "9", "0,5 à 2 Go", "≈ 6 Go"], ["Postes VM", "4", "0,5 à 1 Go", "≈ 3 Go"], ["VPCS, switchs GNS3", "13", "—", "négligeable"],
    ["Total estimé", "33", "", "≈ 18 Go"]], [3600, 1400, 2000, 2354], { fillFn: (r) => r[0].startsWith("Total") ? "E2EFDA" : null }),
  caption("Tableau", "Bilan des ressources de la maquette"),
  P("Avec 16 Go de RAM ou moins, la maquette est répartie sur deux serveurs de calcul GNS3, ou le SIEM est placé hors de GNS3 et relié par un nuage, comme le prévoient les consignes."));

// ---------- 4. Architecture cible ----------
const CUT = body.length;
const archLand = [H1("4. Architecture cible"),
  P("L’architecture APRÈS sépare chaque population dans son VLAN, place les services publiés en DMZ et fait passer tout trafic entre zones par le cluster FortiGate, qui applique une règle explicite et journalisée."),
  heading(2, "4.1 Schéma de la maquette (APRÈS)"),
  img(path.join(B, "topologie/topologie_projet.png"), 720), caption("Figure", "Topologie de la maquette GNS3 (APRÈS)")];
const arch2 = [
  H2("4.2 Défense en profondeur"),
  table(["Couche", "Mesures mises en œuvre"], [
    ["1. Physique", "Cluster HA actif-passif, double lien WAN, heartbeat dédié"],
    ["2. Périmètre", "Pare-feu, VIP limitées à Moodle et au mail, scolarité jamais publiée"],
    ["3. Réseau", "Sept VLAN, DMZ, isolation client, refus implicite journalisé"],
    ["4. Hôte / VPN", "IPsec par certificats, sélecteurs /32, campus 2 en tunnel"],
    ["5. Administration", "Administration depuis le VLAN IT seulement, port 4443, comptes de l’annuaire avec MFA"],
    ["6. Application", "IPS, filtrage web, DNS et applicatif, mode examen"],
    ["7. Données et identité", "Annuaire, MFA enseignants, PKI, SIEM et alertes, sauvegardes"]], [2400, 6954], { boldFirst: true }),
  caption("Tableau", "Mesures par couche de défense en profondeur")];

// ---------- 5. Adressage ----------
add(H1("5. Plan d’adressage"),
  P([t("Le plan reprend les adresses imposées par le sujet et les complète. Les réseaux privés suivent l’esprit de la RFC 1918 au sein de la maquette"), cite(26), t(".")]),
  H2("5.1 Internet simulé et liens WAN"),
  table(["Segment", "Réseau", "Adresses"], [
    ["WAN1 campus ↔ FAI-1", "193.0.0.0/26", "FAI-1 Fa0/0 .62 · FG-CAMPUS port1 .1 · VIP Moodle .2 · VIP Mail .3"],
    ["WAN2 campus ↔ FAI-2", "172.0.0.0/27", "FAI-2 Fa0/0 .30 · FG-CAMPUS port2 .1"],
    ["Centre de calcul ↔ FAI-1", "193.0.0.88/29", "FAI-1 Fa0/1 .94 · FG-CALCUL port1 .90"],
    ["Campus 2 ↔ FAI-2", "172.0.0.32/28", "FAI-2 Fa0/1 .46 · FG-CAMPUS2 port1 .40"],
    ["Backbone FAI-1 ↔ FAI-2", "100.64.0.0/30", "FAI-1 Fa1/0 .1 · FAI-2 Fa1/0 .2"],
    ["Internet / PC-EXT", "8.8.8.0/24", "FAI-1 Fa2/0 .1 · PC-EXT 8.8.8.8"]], [2600, 1700, 5054]),
  caption("Tableau", "Adressage Internet et WAN"),
  encadre("Choix de découpage", ["Les /24 du sujet sont découpés : en /25, les adresses 172.0.0.40 (campus 2) et 193.0.0.90 (centre de calcul) tombaient dans les réseaux WAN du campus et le pare-feu les croyait directement connectées. Cette erreur a été détectée par les tests."], "B9770E", "FFF7E6"),
  gap(),
  H2("5.2 Campus principal"),
  table(["Zone", "Réseau", "Passerelle", "Équipements"], [
    ["VLAN 10 SERVEURS", "10.0.0.0/24", "10.0.0.254", "SRV-SCOL .10 (8443) · SRV-EXAM .20 (443)"],
    ["VLAN 20 IT", "20.0.0.0/24", "20.0.0.254", "SRV-LDAP .5 · SRV-CA .6 · SRV-SIEM .7 · PC-ADM-IT .10"],
    ["VLAN 30 ENSEIGNANTS", "30.0.0.0/24", "30.0.0.254", "PC-ENS .10 · DHCP .50–.200"],
    ["VLAN 35 ADMINISTRATIF", "35.0.0.0/24", "35.0.0.254", "PC-ADM .10 · DHCP .50–.200"],
    ["VLAN 40 ÉTUDIANTS", "40.0.0.0/22", "40.0.3.254", "PC-ETU1/2/3 · DHCP 40.0.0.10–40.0.3.200"],
    ["VLAN 45 SALLES-EXAMEN", "45.0.0.0/24", "45.0.0.254", "PC-SALLE .10"],
    ["VLAN 48 RECHERCHE", "48.0.0.0/24", "48.0.0.254", "PC-RECH .10"],
    ["DMZ (port4)", "60.0.0.0/24", "60.0.0.254", "SRV-MOODLE .10 · SRV-MAIL .11"]], [2300, 1500, 1400, 4154]),
  caption("Tableau", "Adressage du campus principal"),
  H2("5.3 Campus 2, centre de calcul et tunnels"),
  table(["Zone", "Réseau", "Passerelle", "Équipements"], [
    ["Campus 2 VLAN 50", "10.0.50.0/24", "10.0.50.254", "PC-C2 .10"], ["Campus 2 VLAN 51 (salle)", "10.0.51.0/24", "10.0.51.254", "PC-C2-SALLE .10"],
    ["Centre de calcul", "10.0.60.0/24", "10.0.60.254", "NŒUD-CALCUL .10 · NŒUD-2 .11"]], [2600, 1500, 1400, 3854]),
  caption("Tableau", "Adressage du campus 2 et du centre de calcul"),
  table(["Tunnel", "Extrémités", "Authentification", "Sélecteurs"], [
    ["VPN_C2 / VPN_C2_B", "172.0.0.1 ou 193.0.0.1 ↔ 172.0.0.40", "Clé partagée", "0.0.0.0/0 (route-based)"],
    ["VPN_CALCUL / _B", "193.0.0.1 ou 172.0.0.1 ↔ 193.0.0.90", "Certificats + CRL", "48.0.0.10/32 ↔ 10.0.60.10/32 TCP 22"]], [2000, 3200, 1800, 2354]),
  caption("Tableau", "Tunnels IPsec"));

// ---------- 6. Matrice des flux ----------
const flux = [
  ["F1", "Étudiants → Internet", "vlan40 (GRP_ETU)", "Internet", "HTTP/HTTPS/DNS", "Oui", "104"],
  ["F2", "Étudiants → Moodle", "vlan40 (GRP_ETU)", "SRV_MOODLE", "HTTPS", "Non", "103"],
  ["F3", "Isolation client", "vlan40", "vlan40", "Refus", "—", "101"],
  ["F4", "Étudiants → scolarité", "vlan40", "SRV_SCOL", "Refus", "—", "102"],
  ["F5", "Enseignants → scolarité (MFA)", "vlan30 (GRP_ENS)", "SRV_SCOL", "TCP 8443", "Non", "201"],
  ["F6", "Enseignants → Moodle, mail", "vlan30", "MOODLE, MAIL", "443, 993", "Non", "202"],
  ["F7", "Enseignants → Internet", "vlan30", "Internet", "HTTP/HTTPS/DNS", "Oui", "203"],
  ["F8", "Administratifs → scolarité", "vlan35 (GRP_ADM)", "SRV_SCOL", "TCP 8443", "Non", "301"],
  ["F9", "Administratifs → Moodle, mail", "vlan35", "MOODLE, MAIL", "443, 993", "Non", "302"],
  ["F10", "Administratifs → Internet", "vlan35", "Internet", "HTTP/HTTPS/DNS", "Oui", "303"],
  ["F11", "Salles → plateforme d’examen", "vlan45, salle C2", "SRV_EXAM", "HTTPS", "Non", "401"],
  ["F12", "Mode examen : reste refusé", "vlan45, salle C2", "any (SCH_EXAMEN)", "Refus", "—", "402"],
  ["F13", "Salles hors examen → Moodle", "vlan45, salle C2", "SRV_MOODLE", "HTTPS", "Non", "403"],
  ["F14", "Salles hors examen → Internet", "vlan45, salle C2", "Internet", "HTTP/HTTPS/DNS", "Oui", "404"],
  ["F15", "Recherche → centre de calcul", "PC_RECH", "10.0.60.10/32", "TCP 22", "Non", "501"],
  ["F16", "Recherche → Internet", "vlan48", "Internet", "HTTP/HTTPS/DNS", "Oui", "502"],
  ["F17", "Campus 2 → Moodle", "VPN_C2", "SRV_MOODLE", "HTTPS", "Non", "601"],
  ["F18", "Enseignants C2 → scolarité", "VPN_C2 (GRP_ENS)", "SRV_SCOL", "TCP 8443", "Non", "602"],
  ["F19", "FG-CAMPUS2 → SIEM, annuaire", "VPN_C2", "SIEM, LDAP", "514, 636, 1812", "Non", "603"],
  ["F20", "Moodle, mail → annuaire", "DMZ", "SRV_LDAP", "LDAPS", "Non", "701"],
  ["F21", "Serveurs → SIEM", "DMZ, vlan10", "SRV_SIEM", "Syslog", "Non", "702"],
  ["F22", "Serveurs → mises à jour", "DMZ, vlan10, vlan20", "Internet", "HTTP/HTTPS/DNS/NTP", "Oui", "703"],
  ["F23", "Poste IT → administration", "PC_ADM_IT", "Serveurs", "SSH, 443, 8443", "Non", "704"],
  ["F24", "8443 depuis Internet", "Internet", "VIP, SRV_SCOL", "Refus", "—", "801"],
  ["F25", "Scolarité jamais publiée", "Internet", "SRV_SCOL", "Refus", "—", "802"],
  ["F26", "Publication Moodle (IPS)", "Internet", "VIP_MOODLE", "HTTPS", "VIP", "803"],
  ["F27", "Publication mail (IPS)", "Internet", "VIP_MAIL", "443, 993", "VIP", "804"],
  ["F28", "Tout le reste", "any", "any", "Refus", "—", "implicite"]];
add(H1("6. Matrice des flux et politique de filtrage"),
  P([t("Chaque ligne de la matrice correspond à un besoin métier et à une règle du FortiGate. Toutes les règles sont journalisées, il n’existe aucune règle « all → all » et le refus implicite est journalisé, conformément aux bonnes pratiques de filtrage"), cite(13, 14), t(".")]),
  table(["N°", "Besoin métier", "Source", "Destination", "Service", "NAT", "Règle"], flux,
    [520, 2550, 1600, 1500, 1500, 600, 1084], { size: 16, fillFn: (r) => r[4] === "Refus" ? "FDECEA" : null }),
  caption("Tableau", "Matrice des flux (toutes les lignes sont journalisées)"),
  P("Les règles sont nommées « Source_vers_Destination » et leur commentaire reprend le besoin métier. L’ordre d’évaluation place les refus explicites (isolation, scolarité) avant les autorisations et la règle 402 du mode examen avant les règles « hors examen »."));

// ---------- 7. Mise en œuvre ----------
add(H1("7. Mise en œuvre des exigences"),
  H2("7.1 Portail captif et isolation des étudiants"),
  P([t("Le VLAN 40 est protégé par le portail captif du FortiGate, adossé à l’annuaire en LDAPS"), cite(5, 21), t(". Les étudiants n’atteignent qu’Internet (filtré) et Moodle. Les postes ne peuvent pas communiquer entre eux : les ports d’accès du commutateur sont protégés et une règle de refus intra-interface est journalisée.")]),
  kv([["Interface", "vlan40 — 40.0.3.254/22"], ["Mode de sécurité", "captive-portal, groupe GRP_ETU"], ["Annuaire", "SRV-LDAP 20.0.0.5:636 (LDAPS, CA Hodan), attribut memberOf"],
    ["Durée de session", "240 min (hard-timeout)"], ["Exclusion d’un étudiant", "Retrait de GRP_ETU + déconnexion immédiate par script (< 5 min)"],
    ["Isolation", "switchport protected (SW-CŒUR) + règle 101 ETU_vers_ETU_ISOLATION"], ["DNS", "FortiGate (filtrage DNS appliqué avant authentification)"]]),
  caption("Tableau", "Paramètres du portail captif"),
  H2("7.2 Mode examen"),
  P("Le mode examen repose sur des planifications. Pendant SCH_EXAMEN, la règle 402 refuse tout trafic des salles sauf vers la plateforme d’examen (règle 401, placée avant). En dehors, les règles 403 et 404 s’appliquent ; leur option schedule-timeout coupe les sessions ouvertes au début de l’examen. La salle du campus 2 envoie tout son trafic dans le tunnel : le mode examen est donc piloté depuis le site principal."),
  table(["Objet", "Créneau", "Effet"], [
    ["SCH_EXAMEN", "Tous les jours 08:00–12:00 (modifiable)", "Règle 402 active : seul SRV-EXAM est joignable"],
    ["SCH_HORS_EXAMEN", "00:00–08:00 et 12:00–23:59", "Règles 403 et 404 : Moodle et Internet filtré"],
    ["Shaping (pendant l’examen)", "SCH_EXAMEN", "SRV-EXAM prioritaire (20 Mbit/s garantis), étudiants limités à 20 Mbit/s"]], [2400, 3000, 3954]),
  caption("Tableau", "Planifications du mode examen"),
  H2("7.3 Publication et protection des services"),
  kv([["VIP_MOODLE", "193.0.0.2 → 60.0.0.10, HTTPS, profil IPS"], ["VIP_MAIL", "193.0.0.3 → 60.0.0.11, HTTPS et IMAPS, profil IPS"],
    ["Scolarité", "Jamais publiée : règles 801 (8443 refusé) et 802 (tout refusé), journalisées"],
    ["Enseignants distants", "Passent par le VPN, jamais par une publication"]]),
  caption("Tableau", "Publication des services"),
  H2("7.4 VPN IPsec"),
  P([t("Les tunnels utilisent IKEv2"), cite(17, 18), t(". Le tunnel vers le centre de calcul s’authentifie par certificats émis par la PKI de l’université et vérifie la liste de révocation"), cite(19), t(". La licence d’évaluation limite le chiffrement ; les algorithmes de production sont indiqués ci-dessous, conformément aux recommandations du NIST"), cite(15), t(".")]),
  table(["Paramètre", "VPN_C2", "VPN_CALCUL"], [
    ["Interface (secours)", "port2 (port1)", "port1 (port2)"], ["Pair", "172.0.0.40", "193.0.0.90"],
    ["Authentification", "Clé partagée", "Certificats PKI Hodan + CRL"], ["Sélecteurs", "0.0.0.0/0 (route-based)", "48.0.0.10/32 ↔ 10.0.60.10/32, TCP 22"],
    ["Algorithmes (évaluation)", "3DES-SHA256, DH 14", "3DES-SHA256, DH 14"], ["Algorithmes (production)", "AES256-GCM, PRF SHA384, DH 20", "AES256-GCM, PRF SHA384, DH 20"],
    ["Bascule", "VPN_C2_B (monitor)", "VPN_CALCUL_B (monitor)"]], [2600, 3200, 3554], { boldFirst: true }),
  caption("Tableau", "Paramètres des tunnels IPsec"),
  H2("7.5 Filtrage web, DNS et applicatif"),
  table(["Catégorie bloquée", "Justification"], [
    ["Jeux d’argent", "Usage contraire au règlement intérieur"], ["Contenu adulte", "Protection des mineurs et du réseau public"],
    ["Sites malveillants, hameçonnage", "Prévention des vols de comptes (incident d’origine)"], ["Proxy et contournement", "Empêche de contourner le filtrage et le mode examen"],
    ["Plagiat, triche", "Intégrité des examens"], ["Pair-à-pair (contrôle applicatif)", "Bande passante et droit d’auteur"]], [3400, 5954], { boldFirst: true }),
  caption("Tableau", "Catégories filtrées pour les étudiants"),
  P("Sans abonnement FortiGuard, la démonstration s’appuie sur la liste locale de domaines du filtre DNS ; chaque blocage produit une ligne de journal envoyée au SIEM."),
  H2("7.6 Authentification à deux facteurs des enseignants"),
  P([t("L’accès à la scolarité exige l’appartenance au groupe GRP_ENS, vérifiée par FreeRADIUS"), cite(9, 20), t(", qui contrôle le mot de passe dans l’annuaire puis un code à usage unique TOTP"), cite(22), t(". Cette approche suit les recommandations du NIST sur l’authentification multifacteur"), cite(16), t(". Chaque connexion est journalisée et transmise au SIEM.")]),
  H2("7.7 Socle technique commun"),
  table(["Exigence", "Mise en œuvre"], [
    ["Haute disponibilité", "Cluster actif-passif FG-CAMPUS-A (priorité 200) / B (100), heartbeat port5 + port6, session-pickup"],
    ["Double WAN", "Deux routes par défaut (même distance, priorités 1 et 20), link-monitor vers chaque FAI"],
    ["Annuaire central", "OpenLDAP (overlay memberOf, LDAPS, ACL), groupes GRP_ETU, GRP_ENS, GRP_ADM, GRP_ADMIN_FW"],
    ["PKI interne", "CA racine Hodan, certificats FortiGate (VPN et administration), LDAP et serveurs ; CRL publiée"],
    ["SIEM", "rsyslog + moteur d’alertes : 8 règles (voir section 8.4)"],
    ["Sauvegarde", "API FortiGate depuis SRV-SIEM toutes les 4 h, empreinte SHA-256, rétention 30 jours"],
    ["Administration durcie", "HTTPS 4443 et SSH depuis le VLAN 20 seulement, verrouillage après 3 échecs, comptes de l’annuaire avec MFA"]],
    [2400, 6954], { boldFirst: true }),
  caption("Tableau", "Mise en œuvre du socle technique commun"));

// ---------- 8. Validation ----------
const res = fs.readFileSync(path.join(B, "preuves/resultats_tests.txt"), "utf8").split("\n");
const rows = []; let section = "";
for (const l of res) {
  const s = l.match(/^=== (.*) ===$/); if (s) { section = s[1]; continue; }
  const m = l.match(/^(\S+)\s+(PASS|FAIL)\s+attendu=(\S+)\s+obtenu=(\S+)\s+(.*)$/);
  if (m) rows.push([m[1], section.split(".")[0], m[5].trim(), m[3], m[4], m[2] === "PASS" ? "Réussi" : "Échec"]);
}
const inc = fs.readFileSync(path.join(B, "preuves/journal_incident.txt"), "utf8").split("\n")
  .map(l => l.replace(/^(\S+ \S+ )/, "").replace(/devid="[^"]*" vd="root" /, "")).join("\n");
const al = fs.readFileSync(path.join(B, "preuves/alertes_siem.txt"), "utf8").trim().split("\n").map(l => {
  const m = l.match(/^ALERTE (\S+ \S+) (\S+) (.*)$/); return m ? [m[2].replace(/_/g, " "), m[1], m[3]] : null; }).filter(Boolean);
add(H1("8. Validation"),
  H2("8.1 Méthode"),
  P("Les tests ont été rejoués automatiquement dans un laboratoire de validation qui reproduit chaque équipement de la maquette : même adressage, même base de règles (mêmes numéros), IPsec réel (clé partagée et certificats avec CRL), OpenLDAP et FreeRADIUS réels avec les fichiers livrés, SIEM rsyslog avec les règles d’alerte livrées. Le comportement des FortiGate y est reproduit par une traduction fidèle de leur base de règles."),
  table(["Domaine", "Tests", "Résultat"], [
    ["A. Portail captif et isolation", "13", "13 / 13"], ["B. Filtrage DNS", "2", "2 / 2"], ["C. MFA enseignants", "7", "7 / 7"],
    ["D. Administratif", "3", "3 / 3"], ["E. Mode examen (2 campus)", "10", "10 / 10"], ["F. Publication", "9", "9 / 9"],
    ["G. VPN recherche", "4", "4 / 4"], ["H. Campus 2", "3", "3 / 3"], ["I–J. Administration, annuaire", "5", "5 / 5"],
    ["K. Double WAN", "2", "2 / 2"], ["L. Exclusion < 5 min", "3", "3 / 3"], ["M. Priorité examen", "2", "2 / 2"],
    ["N. Scénario d’incident", "4", "4 / 4"], ["O. SIEM et alertes", "11", "11 / 11"], ["P. PKI, révocation", "1", "1 / 1"],
    ["Total", "79", "79 / 79"]], [5000, 1500, 2854], { fillFn: (r) => r[0] === "Total" ? "E2EFDA" : null }),
  caption("Tableau", "Synthèse des résultats de tests"),
  H2("8.2 Cahier de tests détaillé"),
  table(["Test", "Dom.", "Description", "Attendu", "Obtenu", "Verdict"], rows, [650, 550, 5254, 900, 900, 1100],
    { size: 15, fillFn: (r) => r[5] === "Réussi" ? "EEF7EE" : "FDECEA" }),
  caption("Tableau", "Cahier de tests (79 tests)"),
  H2("8.3 Scénario d’incident rejoué"), (numInst = 2, gap(0)),
  num("Un étudiant (PC-ETU2, 40.0.0.12) obtient par hameçonnage le mot de passe de l’enseignant prof1."),
  num("Il se connecte au portail du Wi-Fi étudiant avec ce compte : refus, car prof1 n’appartient pas à GRP_ETU. La tentative est journalisée et l’alerte A1 est levée."),
  num("Authentifié avec son propre compte, il tente d’atteindre SRV-SCOL sur le port 8443 : refus par la règle 102. Même depuis le VLAN enseignants, le mot de passe seul ne suffit pas (code TOTP exigé)."),
  num("Depuis une salle en mode examen, il tente Internet et Moodle : refus par la règle 402."),
  ...code(inc), caption("Figure", "Journaux FortiGate du scénario d’incident reçus par le SIEM"),
  P("Ce que les journaux ne montrent pas : la façon dont le mot de passe a été volé (courriel d’hameçonnage), à rechercher dans les journaux de la messagerie ; une tentative externe avec le mot de passe seul échoue au RADIUS et apparaît dans le journal de l’annuaire, pas dans celui du pare-feu."),
  H2("8.4 Alertes du SIEM"),
  table(["Alerte", "Horodatage", "Message"], al, [2900, 1700, 4754], { size: 15 }),
  caption("Tableau", "Alertes SIEM déclenchées"),
  P([t("Les alertes A1 à A3 sont déclenchées par des actions réelles du laboratoire ; A4 à A8, qui dépendent de l’heure ou du volume, par le rejeu de journaux horodatés. La gestion des journaux suit les principes du NIST"), cite(12), t(" et le format syslog"), cite(23), t(".")]));

// ---------- 9. Limites ----------
add(H1("9. Limites et recommandations"),
  H2("9.1 Erreurs détectées par les tests et corrigées"),
  table(["Erreur", "Correction"], [
    ["Chevauchement des réseaux WAN /25 avec les sites distants", "Découpage en 193.0.0.0/26 et 172.0.0.0/27"],
    ["Template rsyslog utilisé avant sa définition ; champ date= perdu", "Ordre corrigé, utilisation de rawmsg-after-pri"],
    ["Ordre du DN inversé dans les certificats ; CRL sans identifiant de clé", "Politique de la CA et extension CRL corrigées"]], [4800, 4554]),
  caption("Tableau", "Erreurs corrigées grâce aux tests"),
  H2("9.2 Points à valider sur la maquette GNS3"),
  bullet("Syntaxe FortiOS sur la version installée : fuseau horaire, propositions IPsec autorisées par la licence, identifiants de catégories."),
  bullet("Bascule HA, synchronisation des sessions et des tunnels."),
  bullet("Page réelle du portail captif, IPS et filtrage par catégories FortiGuard (licence nécessaire)."),
  bullet("Tunnels de secours et isolation des ports sur IOSvL2."),
  bullet("Scripts d’exclusion, de sauvegarde et de mode examen contre un FortiGate réel."));

// ---------- 10. Conclusion ----------
add(H1("10. Conclusion"),
  P("L’architecture proposée corrige chacune des faiblesses constatées : les populations sont cloisonnées, chaque utilisateur est identifié, la scolarité n’est plus exposée, les examens sont protégés par une planification pilotée depuis le site principal et chaque refus laisse une trace exploitée par le SIEM. La validation montre que les 79 tests passent et que l’attaque imposée échoue à chaque étape."),
  P("Les prochaines étapes consistent à valider sur la maquette GNS3 les points listés en section 9.2, puis à soumettre le dossier à l’audit croisé."));

// ---------- Bibliographie ----------
const biblio = [
  "ABDOUSALAM, Ayanleh. Projet de groupe n° 3 — Université Hodan : campus BYOD, portail captif, plateforme pédagogique et examens en ligne. Académie Arabe des Sciences Administratives, Bancaires et Financières, Master 2 Sécurité Réseau, 2026.",
  "ABDOUSALAM, Ayanleh. Projet de groupe — Consignes communes aux 7 projets et faisabilité GNS3. Académie Arabe, Master 2 Sécurité Réseau, 2026.",
  "FORTINET. FortiOS 7.2 Administration Guide [en ligne]. Sunnyvale : Fortinet. Disponible sur : https://docs.fortinet.com",
  "FORTINET. FortiGate 200F Series Data Sheet [en ligne]. Sunnyvale : Fortinet. Disponible sur : https://www.fortinet.com",
  "FORTINET. FortiOS 7.2 — User & Authentication: LDAP servers, captive portal [en ligne]. Disponible sur : https://docs.fortinet.com",
  "CISCO SYSTEMS. Cisco 3700 Series Multiservice Access Routers — Hardware Installation Guide [en ligne]. San Jose : Cisco. Disponible sur : https://www.cisco.com",
  "CISCO SYSTEMS. Cisco IOS IP Routing Configuration Guide, Release 12.4 [en ligne]. San Jose : Cisco. Disponible sur : https://www.cisco.com",
  "OPENLDAP FOUNDATION. OpenLDAP Software 2.6 Administrator’s Guide [en ligne]. Disponible sur : https://www.openldap.org/doc/admin26/",
  "THE FREERADIUS PROJECT. FreeRADIUS 3.2 Documentation [en ligne]. Disponible sur : https://www.freeradius.org/documentation/",
  "GNS3 TECHNOLOGIES. GNS3 Documentation [en ligne]. Disponible sur : https://docs.gns3.com",
  "STRONGSWAN PROJECT. strongSwan Documentation [en ligne]. Disponible sur : https://docs.strongswan.org",
  "KENT, Karen et SOUPPAYA, Murugiah. Guide to Computer Security Log Management. NIST Special Publication 800-92. Gaithersburg : NIST, 2006.",
  "ANSSI. Recommandations pour la définition d’une politique de filtrage réseau d’un pare-feu. Paris : Agence nationale de la sécurité des systèmes d’information, 2013.",
  "SCARFONE, Karen et HOFFMAN, Paul. Guidelines on Firewalls and Firewall Policy. NIST Special Publication 800-41 Rev. 1. Gaithersburg : NIST, 2009.",
  "BARKER, Elaine et al. Guide to IPsec VPNs. NIST Special Publication 800-77 Rev. 1. Gaithersburg : NIST, 2020.",
  "GRASSI, Paul A. et al. Digital Identity Guidelines: Authentication and Lifecycle Management. NIST Special Publication 800-63B. Gaithersburg : NIST, 2017.",
  "KAUFMAN, Charlie et al. Internet Key Exchange Protocol Version 2 (IKEv2). RFC 7296. IETF, 2014.",
  "KENT, Stephen et SEO, Karen. Security Architecture for the Internet Protocol. RFC 4301. IETF, 2005.",
  "COOPER, David et al. Internet X.509 Public Key Infrastructure Certificate and Certificate Revocation List (CRL) Profile. RFC 5280. IETF, 2008.",
  "RIGNEY, Carl et al. Remote Authentication Dial In User Service (RADIUS). RFC 2865. IETF, 2000.",
  "SERMERSHEIM, Jim (éd.). Lightweight Directory Access Protocol (LDAP): The Protocol. RFC 4511. IETF, 2006.",
  "M’RAIHI, David et al. TOTP: Time-Based One-Time Password Algorithm. RFC 6238. IETF, 2011.",
  "GERHARDS, Rainer. The Syslog Protocol. RFC 5424. IETF, 2009.",
  "IEEE. IEEE Standard for Local and Metropolitan Area Networks — Bridges and Bridged Networks. IEEE Std 802.1Q-2018. New York : IEEE, 2018.",
  "IEEE. IEEE Standard for Local and Metropolitan Area Networks — Port-Based Network Access Control. IEEE Std 802.1X-2020. New York : IEEE, 2020.",
  "REKHTER, Yakov et al. Address Allocation for Private Internets. RFC 1918. IETF, 1996.",
];
add(H1("Bibliographie"),
  P("Références classées dans l’ordre de citation (norme ISO 690). Les numéros entre crochets dans le texte renvoient à cette liste."),
  ...biblio.map((b, i) => new Paragraph({ spacing: { after: 100 }, indent: { left: 560, hanging: 560 },
    children: [t(`[${i + 1}]`, { bold: true, color: TEAL }), new TextRun({ text: "\t", font: FONT }), t(b, { size: 20 })],
    tabStops: [{ type: TabStopType.LEFT, position: 560 }] })));

// ---------- Annexes ----------
const annexes = [];
annexes.push(H1("Annexes — Configuration et vérification de chaque équipement"),
  P("Chaque annexe contient les commandes de configuration, à saisir dans l’ordre, puis les commandes de vérification. Les mêmes contenus existent en fichiers séparés dans le dossier « commandes/ » du projet."),
  table(["Annexe", "Équipement"], cmds.map((d, i) => [String.fromCharCode(65 + i), d.titre]), [1200, 8154]),
  caption("Tableau", "Liste des annexes"),
  encadre("Ordre de mise en place", ["1) Câblage, FAI-1, FAI-2, commutateurs · 2) SRV-CA · 3) SRV-LDAP, RADIUS, SIEM · 4) FG-CAMPUS-A (HA en dernier) puis FG-CAMPUS-B · 5) FG-CAMPUS2, FG-CALCUL · 6) serveurs métier et postes."]));
cmds.forEach((d, i) => {
  const L = String.fromCharCode(65 + i);
  annexes.push(heading(2, `Annexe ${L} — ${d.titre}`), new Paragraph({ pageBreakBefore: false, spacing: { after: 60 }, children: [t("Configuration", { bold: true, color: TEAL })] }), ...code(d.config));
  if (d.verif) annexes.push(gap(80), new Paragraph({ keepNext: true, spacing: { after: 60 }, children: [t("Commandes de vérification", { bold: true, color: TEAL })] }), ...code(d.verif));
  if (i < cmds.length - 1) annexes.push(brk());
});

// =====================================================================
// SOMMAIRE, LISTES
// =====================================================================
const pg = (k) => (PAGES[k] !== undefined ? PAGES[k] : "");
function front() {
  const out = [new Paragraph({ pageBreakBefore: true, spacing: { after: 240 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: TEAL, space: 6 } },
    children: [t("Table des matières", { bold: true, size: 36, color: NAVY })] })];
  toc.filter(h => h.level <= 2).forEach(h => out.push(tocLine(h.text, h.id, h.level, pg(h.id))));
  out.push(new Paragraph({ pageBreakBefore: true, spacing: { after: 200 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: TEAL, space: 6 } },
    children: [t("Liste des figures", { bold: true, size: 32, color: NAVY })] }));
  figs.forEach(f => out.push(tocLine(f.text, f.id, 2, pg(f.id))));
  out.push(new Paragraph({ spacing: { before: 400, after: 200 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: TEAL, space: 6 } },
    children: [t("Liste des tableaux", { bold: true, size: 32, color: NAVY })] }));
  tabs.forEach(f => out.push(tocLine(f.text, f.id, 2, pg(f.id))));
  return out;
}

// =====================================================================
// DOCUMENT
// =====================================================================
const hdr = new Header({ children: [new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: LINE, space: 4 } },
  tabStops: [{ type: TabStopType.RIGHT, position: W }],
  children: [t("Université Hodan — Projet 3", { size: 16, color: "7F7F7F" }), t("\tDossier d’architecture · v1.0", { size: 16, color: "7F7F7F" })] })] });
const ftr = new Footer({ children: [new Paragraph({ border: { top: { style: BorderStyle.SINGLE, size: 4, color: LINE, space: 4 } },
  tabStops: [{ type: TabStopType.RIGHT, position: W }],
  children: [t("Académie Arabe — M2 Sécurité Réseau 2026-2027", { size: 16, color: "7F7F7F" }),
    new TextRun({ font: FONT, size: 16, color: "7F7F7F", children: ["\tPage ", PageNumber.CURRENT, " / ", PageNumber.TOTAL_PAGES] })] })] });
const portrait = { page: { size: { width: 11906, height: 16838 }, margin: { top: 1300, bottom: 1200, left: 1418, right: 1134, header: 600, footer: 600 } } };
const landscape = { page: { size: { width: 11906, height: 16838, orientation: PageOrientation.LANDSCAPE },
  margin: { top: 900, bottom: 800, left: 1000, right: 1000, header: 450, footer: 450 } } };
const hs = (size, color, before, after, border) => ({ run: { font: FONT, size, bold: true, color },
  paragraph: { spacing: { before, after }, keepNext: true, keepLines: true, ...(border ? { border: { bottom: { style: BorderStyle.SINGLE, size: 10, color: TEAL, space: 4 } } } : {}) } });

// le registre (toc/figs/tabs) est rempli pendant la construction du corps : front() est appelé après
const frontMatter = front();
const doc = new Document({
  creator: "Groupe projet 3", title: "Université Hodan — Dossier d’architecture", description: "M2 Sécurité Réseau",
  styles: { default: { document: { run: { font: FONT, size: 22 } },
    heading1: hs(34, NAVY, 0, 240, true), heading2: hs(26, TEAL, 280, 120), heading3: hs(23, "404040", 200, 80) } },
  numbering: { config: [
    { reference: "puces", levels: [{ level: 0, format: LevelFormat.BULLET, text: "▪", alignment: AlignmentType.LEFT,
      style: { run: { color: TEAL }, paragraph: { indent: { left: 560, hanging: 280 } } } }] },
    { reference: "numeros", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 560, hanging: 320 } } } }] }] },
  sections: [
    { properties: { ...portrait, titlePage: true }, headers: { default: hdr, first: new Header({ children: [] }) },
      footers: { default: ftr, first: new Footer({ children: [] }) }, children: [...garde, ...fiche, ...frontMatter, ...body.slice(0, CUT)] },
    { properties: landscape, headers: { default: hdr }, footers: { default: ftr }, children: archLand },
    { properties: portrait, headers: { default: hdr }, footers: { default: ftr }, children: [...arch2, ...body.slice(CUT), ...annexes] },
  ],
});
Packer.toBuffer(doc).then(b => {
  const out = path.join(__dirname, "Rapport_Projet3_Universite_Hodan.docx");
  fs.writeFileSync(out, b);
  fs.writeFileSync(path.join(__dirname, "registre.json"), JSON.stringify({ toc, figs, tabs }, null, 1));
  console.log("écrit", out, b.length, "octets ·", toc.length, "titres ·", figs.length, "figures ·", tabs.length, "tableaux");
});
