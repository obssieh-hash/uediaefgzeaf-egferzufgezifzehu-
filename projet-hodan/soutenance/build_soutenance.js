// Soutenance — Projet 3 Université Hodan (PowerPoint)
// NODE_PATH=<node_modules avec pptxgenjs, react-icons, react, react-dom, sharp> node build_soutenance.js
const path = require("path");
const pptxgen = require("pptxgenjs");
const React = require("react");
const ReactDOMServer = require("react-dom/server");
const sharp = require("sharp");
const fa = require("react-icons/fa");
const { applyTheme } = require(process.env.PPTX_SKILL + "/scripts/apply_theme.js");

const B = path.join(__dirname, "..");
const OUT = path.join(__dirname, "Soutenance_Projet3_Universite_Hodan.pptx");

const THEME = {
  name: "Hodan Cyber", headFontFace: "Cambria", bodyFontFace: "Calibri",
  colors: { dk1: "1A1F2B", lt1: "FFFFFF", dk2: "0E2A47", lt2: "EEF3F8",
    accent1: "0F8B8D", accent2: "D9483B", accent3: "E9A23B", accent4: "2E8B57", accent5: "5B6B7F", accent6: "6C5BA6",
    hlink: "0F8B8D", folHlink: "6C5BA6" },
};
const H = THEME.colors;
const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";            // 13.33 x 7.5 in
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = "Université Hodan — Soutenance du projet 3";
pres.author = "Groupe projet 3";
const C = pres.SchemeColor;

// ---------- icônes ----------
async function icon(name, hex, size = 256) {
  const svg = ReactDOMServer.renderToStaticMarkup(React.createElement(fa[name], { color: "#" + hex, size }));
  const buf = await sharp(Buffer.from(svg)).png().toBuffer();
  return "image/png;base64," + buf.toString("base64");
}
async function iconCircle(slide, name, x, y, d, circle, color, oname) {
  slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: circle }, line: { color: circle }, objectName: oname + "_cercle" });
  const p = d * 0.24;
  slide.addImage({ data: await icon(name, color), x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p, objectName: oname + "_icone" });
}
const shadow = () => ({ type: "outer", color: "000000", blur: 6, offset: 2, angle: 90, opacity: 0.18 });

// ---------- layouts ----------
pres.defineSlideMaster({ title: "TITRE", background: { color: C.text2 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.8, y: 2.0, w: 8.6, h: 1.6, fontFace: THEME.headFontFace, fontSize: 44, bold: true, color: C.background1, valign: "bottom", align: "left", margin: 0 }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 0.8, y: 3.75, w: 8.6, h: 1.1, fontSize: 20, color: C.background2, valign: "top", margin: 0 }, text: "" } },
  ] });
pres.defineSlideMaster({ title: "SECTION", background: { color: C.text2 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.8, y: 3.0, w: 11.7, h: 1.2, fontFace: THEME.headFontFace, fontSize: 40, bold: true, color: C.background1, align: "left", margin: 0 }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 0.8, y: 4.25, w: 11.7, h: 0.8, fontSize: 18, color: C.accent3, margin: 0 }, text: "" } },
  ], slideNumber: { x: 12.3, y: 6.95, w: 0.6, h: 0.35, fontSize: 11, color: C.background2, align: "right" } });
pres.defineSlideMaster({ title: "CONTENU", background: { color: C.background1 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.35, w: 12.1, h: 0.85, fontFace: THEME.headFontFace, fontSize: 32, bold: true, color: C.text2, valign: "middle", align: "left", margin: 0 }, text: "" } },
    { text: { text: "Université Hodan · Projet 3 · M2 Sécurité Réseau", options: { x: 0.6, y: 6.98, w: 8, h: 0.32, fontSize: 10, color: C.accent5, margin: 0 } } },
  ], slideNumber: { x: 12.1, y: 6.95, w: 0.6, h: 0.35, fontSize: 11, color: C.accent5, align: "right" } });

function slide(master, section, title, sub) {
  const s = pres.addSlide({ masterName: master, sectionTitle: section });
  s.addText(title, { placeholder: "title" });
  if (sub) s.addText(sub, { placeholder: "body" });
  return s;
}
function card(s, x, y, w, h, oname, fill = C.background2) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: fill }, line: { color: fill }, shadow: shadow(), objectName: oname });
}
const txt = (s, text, o) => s.addText(text, { isTextBox: true, margin: 0, fontSize: 14, color: C.text1, valign: "top", ...o });

(async () => {
// =========================================================== 1. TITRE
pres.addSection({ title: "Introduction" });
let s = slide("TITRE", "Introduction", "Université Hodan", "Sécuriser un campus BYOD : portail captif, examens en ligne et VPN recherche");
txt(s, "PROJET DE GROUPE — SUJET N° 3", { x: 0.8, y: 1.45, w: 8, h: 0.4, fontSize: 16, bold: true, color: C.accent3, charSpacing: 2 });
txt(s, "Master 2 Sécurité Réseau · Académie Arabe · 2026-2027\nEnseignant : Ayanleh Abdousalam", { x: 0.8, y: 5.6, w: 8, h: 0.8, fontSize: 14, color: C.background2 });
await iconCircle(s, "FaShieldAlt", 9.9, 2.0, 2.6, H.accent1, "FFFFFF", "bouclier");
txt(s, "FortiGate F200 · Cisco 3745 · GNS3", { x: 9.4, y: 4.85, w: 3.6, h: 0.4, fontSize: 14, color: C.background2, align: "center" });
s.addNotes("Présentation du groupe et du rôle de chacun (chef de projet, architecte, intégrateur pare-feu, intégrateur systèmes, responsable tests). Annoncer le plan : problème, architecture, mise en œuvre, preuves, démonstration.");

// =========================================================== 2. EXISTANT
s = slide("CONTENU", "Introduction", "Existant : un compte volé suffit à modifier des notes");
s.addImage({ path: path.join(B, "topologie/topologie_avant.png"), x: 0.6, y: 1.45, w: 5.2, h: 4.85, sizing: { type: "contain", w: 5.2, h: 4.85 }, objectName: "schema_avant" });
const constats = [
  ["FaWifi", "Un seul Wi-Fi, mot de passe affiché", "Aucune trace de qui est connecté"],
  ["FaServer", "Scolarité dans le VLAN administratif", "Un poste compromis atteint les notes"],
  ["FaClipboardCheck", "Salles d’examen sur le réseau étudiant", "Triche possible pendant les examens"],
  ["FaUserSecret", "Compte enseignant hameçonné", "Des notes ont été modifiées"]];
for (let i = 0; i < constats.length; i++) {
  const y = 1.45 + i * 1.25;
  card(s, 6.2, y, 6.5, 1.05, `constat_${i}`);
  await iconCircle(s, constats[i][0], 6.4, y + 0.18, 0.7, H.accent2, "FFFFFF", `constat_${i}`);
  txt(s, constats[i][1], { x: 7.3, y: y + 0.17, w: 5.2, h: 0.38, fontSize: 16, bold: true, color: C.text2 });
  txt(s, constats[i][2], { x: 7.3, y: y + 0.57, w: 5.2, h: 0.35, fontSize: 14, color: C.accent5 });
}
s.addNotes("L’audit de l’existant fait ressortir quatre faiblesses. La plus grave : l’incident d’hameçonnage montre qu’un simple mot de passe donne accès aux notes.");

// =========================================================== 3. OBJECTIFS
s = slide("CONTENU", "Introduction", "Huit exigences à satisfaire et à prouver");
const ex = [
  ["FaSitemap", "Populations isolées", "7 VLAN + DMZ"], ["FaWifi", "Portail captif", "Annuaire + isolation"],
  ["FaClock", "Mode examen", "Planifié, 2 campus"], ["FaGlobe", "Publication", "Moodle + mail par VIP"],
  ["FaRoute", "VPN recherche", "1 poste, 1 adresse, 1 port"], ["FaEyeSlash", "Filtrage web et DNS", "Refus journalisés"],
  ["FaKey", "MFA enseignants", "Mot de passe + code TOTP"], ["FaUserSecret", "Attaque rejouée", "Doit échouer, preuves à l’appui"]];
for (let i = 0; i < ex.length; i++) {
  const col = i % 4, row = Math.floor(i / 4), x = 0.6 + col * 3.1, y = 1.55 + row * 2.6;
  card(s, x, y, 2.8, 2.3, `exigence_${i}`);
  await iconCircle(s, ex[i][0], x + 0.25, y + 0.25, 0.8, H.accent1, "FFFFFF", `exigence_${i}`);
  txt(s, ex[i][1], { x: x + 0.25, y: y + 1.2, w: 2.35, h: 0.45, fontSize: 17, bold: true, color: C.text2 });
  txt(s, ex[i][2], { x: x + 0.25, y: y + 1.65, w: 2.35, h: 0.5, fontSize: 14, color: C.accent5 });
}
s.addNotes("Les huit exigences de la direction, plus les exigences avancées (exclusion en moins de 5 minutes, priorité examen, second campus, partage de compte) et le socle commun (HA, double WAN, annuaire, PKI, SIEM, sauvegarde).");

// =========================================================== 4. ARCHITECTURE
pres.addSection({ title: "Architecture" });
s = slide("SECTION", "Architecture", "Architecture cible", "Trois sites, un cluster HA, sept zones cloisonnées");
s.addNotes("Transition vers l’architecture.");

s = slide("CONTENU", "Architecture", "Tout trafic entre zones passe par le cluster FortiGate");
s.addImage({ path: path.join(B, "topologie/topologie_projet.png"), x: 0.6, y: 1.3, w: 8.75, h: 5.55, sizing: { type: "contain", w: 8.75, h: 5.55 }, objectName: "schema_apres" });
const zones = [["Internet simulé", "FAI-1 et FAI-2 (Cisco 3745), PC-EXT", H.accent5], ["Campus principal", "Cluster HA, 7 VLAN, DMZ", H.accent1],
  ["Campus 2", "IPsec, salle d’examen pilotée", H.accent4], ["Centre de calcul", "IPsec par certificats", H.accent6]];
for (let i = 0; i < zones.length; i++) {
  const y = 1.4 + i * 1.33;
  card(s, 9.65, y, 3.05, 1.13, `zone_${i}`);
  s.addShape(pres.shapes.OVAL, { x: 9.85, y: y + 0.2, w: 0.28, h: 0.28, fill: { color: zones[i][2] }, line: { color: zones[i][2] }, objectName: `zone_${i}_pastille` });
  txt(s, zones[i][0], { x: 10.25, y: y + 0.15, w: 2.35, h: 0.38, fontSize: 15, bold: true, color: C.text2 });
  txt(s, zones[i][1], { x: 9.85, y: y + 0.58, w: 2.75, h: 0.45, fontSize: 12, color: C.accent5 });
}
s.addNotes("Lecture du schéma : en haut l’Internet simulé avec deux FAI ; à gauche le centre de calcul, à droite le campus 2 ; en bas le campus principal avec le cluster HA, la DMZ, le switch cœur et les VLAN. Les tunnels IPsec sont en pointillés.");

// =========================================================== 5. ÉQUIPEMENTS
s = slide("CONTENU", "Architecture", "33 équipements émulés dans GNS3");
const eq = [["fortigate_f200", "FortiGate F200", "4 · cluster HA + 2 sites"], ["cisco_3745", "Cisco 3745", "2 · FAI-1 et FAI-2"],
  ["switch_iosvl2", "Switch IOSvL2", "1 · SW-CŒUR, 7 VLAN"], ["switch_gns3", "Switchs GNS3", "6 · WAN, DMZ, salles, sites"],
  ["serveur_debian", "Serveurs Debian", "9 · métier et socle"], ["vpcs", "Postes VPCS / VM", "11 · utilisateurs"]];
for (let i = 0; i < eq.length; i++) {
  const col = i % 3, row = Math.floor(i / 3), x = 0.6 + col * 4.1, y = 1.45 + row * 2.75;
  card(s, x, y, 3.85, 2.5, `equipement_${i}`);
  s.addImage({ path: path.join(B, `rapport/images/${eq[i][0]}.png`), x: x + 0.2, y: y + 0.2, w: 3.45, h: 1.3, sizing: { type: "contain", w: 3.45, h: 1.3 }, objectName: `equipement_${i}_image` });
  txt(s, eq[i][1], { x: x + 0.25, y: y + 1.62, w: 3.35, h: 0.4, fontSize: 17, bold: true, color: C.text2 });
  txt(s, eq[i][2], { x: x + 0.25, y: y + 2.02, w: 3.35, h: 0.35, fontSize: 14, color: C.accent5 });
}
s.addNotes("Environ 18 Go de RAM au total. Les FortiGate F200 tournent en FortiGate-VM dans GNS3 (2 Go chacun). Les routeurs Cisco 3745 ont deux modules NM-1FE-TX.");

// =========================================================== 6. FLUX
s = slide("CONTENU", "Architecture", "28 flux, chacun justifié par un besoin métier");
const stats = [["28", "lignes dans la matrice des flux"], ["0", "règle « all → all »"], ["100 %", "des règles journalisées"]];
for (let i = 0; i < stats.length; i++) {
  card(s, 0.6, 1.45 + i * 1.8, 3.3, 1.55, `stat_${i}`);
  txt(s, stats[i][0], { x: 0.85, y: 1.55 + i * 1.8, w: 2.8, h: 0.85, fontSize: 48, bold: true, color: i === 1 ? C.accent2 : C.accent1, fontFace: THEME.headFontFace });
  txt(s, stats[i][1], { x: 0.85, y: 2.42 + i * 1.8, w: 2.9, h: 0.45, fontSize: 14, color: C.text1 });
}
const hd = { bold: true, color: H.lt1, fill: { color: H.dk2 }, fontSize: 13 };
const rowsF = [
  ["101", "Étudiant → étudiant", "Refus (isolation)"], ["102", "Étudiants → scolarité", "Refus"],
  ["103 / 104", "Étudiants → Moodle / Internet", "Autorisé si authentifié"], ["201", "Enseignants → scolarité 8443", "MFA obligatoire"],
  ["401", "Salles → plateforme d’examen", "Toujours autorisé"], ["402", "Salles → tout le reste", "Refus pendant l’examen"],
  ["501", "PC-RECH → nœud de calcul", "SSH via IPsec"], ["801 / 802", "Internet → scolarité", "Toujours refusé"],
  ["803 / 804", "Internet → Moodle, mail", "VIP + IPS"]];
s.addTable([[{ text: "Règle", options: hd }, { text: "Flux", options: hd }, { text: "Décision", options: hd }],
  ...rowsF.map((r, i) => r.map((c, j) => ({ text: c, options: { fontSize: 13, color: H.dk1, bold: j === 0,
    fill: { color: r[2].startsWith("Refus") || r[2].startsWith("Toujours refusé") ? "FBE7E5" : (i % 2 ? "FFFFFF" : H.lt2) } } })))],
  { x: 4.3, y: 1.45, w: 8.4, colW: [1.4, 4.0, 3.0], rowH: 0.47, border: { type: "solid", pt: 0.5, color: "C9D3DE" }, valign: "middle", objectName: "regles" });
s.addNotes("Méthode du cours : la matrice des flux est la seule source de vérité. Les refus explicites (isolation, scolarité) sont placés avant les autorisations, et la règle 402 du mode examen avant les règles hors examen. Le refus implicite est journalisé.");

// =========================================================== 7. PORTAIL
pres.addSection({ title: "Mise en œuvre" });
s = slide("SECTION", "Mise en œuvre", "Mise en œuvre", "Portail captif, mode examen, MFA, VPN et socle commun");
s.addNotes("Transition vers la mise en œuvre.");

s = slide("CONTENU", "Mise en œuvre", "Portail captif : chaque étudiant est identifié et isolé");
const steps = [["FaLaptop", "Connexion au Wi-Fi", "DHCP 40.0.0.0/22, rien ne passe sauf le portail"],
  ["FaKey", "Authentification", "Compte de l’annuaire (LDAPS), groupe GRP_ETU"],
  ["FaGlobe", "Accès ouvert", "Internet filtré et Moodle, identité dans les journaux"],
  ["FaBan", "Exclusion", "Retrait de l’annuaire + déconnexion : coupé en 0,14 s"]];
for (let i = 0; i < steps.length; i++) {
  const x = 0.6 + i * 3.15;
  card(s, x, 1.5, 2.9, 3.0, `etape_${i}`);
  await iconCircle(s, steps[i][0], x + 0.25, 1.75, 0.85, i === 3 ? H.accent2 : H.accent1, "FFFFFF", `etape_${i}`);
  txt(s, `${i + 1}. ${steps[i][1]}`, { x: x + 0.25, y: 2.8, w: 2.45, h: 0.45, fontSize: 17, bold: true, color: C.text2 });
  txt(s, steps[i][2], { x: x + 0.25, y: 3.3, w: 2.45, h: 1.1, fontSize: 14, color: C.text1 });
}
card(s, 0.6, 4.85, 12.1, 1.7, "isolation", "FFF4E5");
await iconCircle(s, "FaShieldAlt", 0.85, 5.15, 1.05, H.accent3, "FFFFFF", "isolation");
txt(s, "Isolation client", { x: 2.15, y: 5.05, w: 10.3, h: 0.45, fontSize: 18, bold: true, color: C.text2 });
txt(s, "Ports étudiants protégés sur SW-CŒUR + règle 101 « ETU_vers_ETU » journalisée : un étudiant ne voit jamais le poste d’un autre. Le DNS du pare-feu bloque les catégories interdites (jeux d’argent, proxy, triche…).", { x: 2.15, y: 5.5, w: 10.3, h: 0.95, fontSize: 14, color: C.text1 });
s.addNotes("Démonstration possible : PC-ETU1 non authentifié ne passe pas ; après connexion il atteint Internet et Moodle ; PC-ETU1 vers PC-ETU2 est refusé (règle 101).");

// =========================================================== 8. MODE EXAMEN
s = slide("CONTENU", "Mise en œuvre", "Mode examen : une seule destination, sur les deux campus");
const cols = [["Hors examen", H.accent4, ["Plateforme d’examen", "Moodle", "Internet filtré"], ["FaCheckCircle", "FaCheckCircle", "FaCheckCircle"]],
  ["Pendant l’examen (SCH_EXAMEN)", H.accent2, ["Plateforme d’examen", "Moodle", "Internet"], ["FaCheckCircle", "FaTimesCircle", "FaTimesCircle"]]];
for (let c = 0; c < 2; c++) {
  const x = 0.6 + c * 4.15;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.45, w: 3.9, h: 0.65, rectRadius: 0.1, fill: { color: cols[c][1] }, line: { color: cols[c][1] }, objectName: `mode_${c}_titre` });
  txt(s, cols[c][0], { x: x + 0.2, y: 1.45, w: 3.5, h: 0.65, fontSize: 16, bold: true, color: C.background1, valign: "middle" });
  card(s, x, 2.25, 3.9, 2.6, `mode_${c}`);
  for (let r = 0; r < 3; r++) {
    const ok = cols[c][3][r] === "FaCheckCircle";
    s.addImage({ data: await icon(cols[c][3][r], ok ? H.accent4 : H.accent2), x: x + 0.3, y: 2.55 + r * 0.72, w: 0.42, h: 0.42, objectName: `mode_${c}_${r}_icone` });
    txt(s, cols[c][2][r], { x: x + 0.9, y: 2.55 + r * 0.72, w: 2.8, h: 0.42, fontSize: 16, color: C.text1, valign: "middle" });
  }
}
card(s, 9.0, 1.45, 3.7, 3.4, "pilotage");
await iconCircle(s, "FaRandom", 9.25, 1.7, 0.8, H.accent6, "FFFFFF", "pilotage");
txt(s, "Piloté depuis le siège", { x: 9.25, y: 2.65, w: 3.25, h: 0.45, fontSize: 17, bold: true, color: C.text2 });
txt(s, "La salle du campus 2 envoie tout son trafic dans le tunnel : la même planification s’applique sur les deux sites.", { x: 9.25, y: 3.1, w: 3.25, h: 1.6, fontSize: 14, color: C.text1 });
txt(s, "Règle 401 avant la règle 402 · sessions coupées au début de l’examen (schedule-timeout) · trafic d’examen prioritaire, étudiants bridés à 20 Mbit/s · alerte si l’examen reste actif 30 min après la fin.", { x: 0.6, y: 5.2, w: 12.1, h: 1.2, fontSize: 15, color: C.accent5 });
s.addNotes("Le mode examen repose sur la planification SCH_EXAMEN. Démonstration : activer le créneau, montrer que PC-SALLE n’atteint plus Internet (règle 402 dans le journal), puis le désactiver.");

// =========================================================== 9. SCOLARITÉ + MFA
s = slide("CONTENU", "Mise en œuvre", "La scolarité n’est jamais publiée et exige deux facteurs");
const chain = [["FaChalkboardTeacher", "Enseignant", "VLAN 30 ou campus 2"], ["FaKey", "Mot de passe", "Vérifié dans l’annuaire"],
  ["FaClock", "Code TOTP", "6 chiffres, toutes les 30 s"], ["FaServer", "SRV-SCOL :8443", "Règle 201, accès journalisé"]];
for (let i = 0; i < chain.length; i++) {
  const x = 0.6 + i * 3.15;
  await iconCircle(s, chain[i][0], x + 0.85, 1.55, 1.1, i === 3 ? H.accent4 : H.accent1, "FFFFFF", `mfa_${i}`);
  txt(s, chain[i][1], { x, y: 2.8, w: 2.8, h: 0.42, fontSize: 17, bold: true, color: C.text2, align: "center" });
  txt(s, chain[i][2], { x, y: 3.22, w: 2.8, h: 0.4, fontSize: 14, color: C.accent5, align: "center" });
  if (i < 3) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + 2.25, y: 1.95, w: 0.5, h: 0.3, fill: { color: C.accent5 }, line: { color: C.accent5 }, objectName: `mfa_fleche_${i}` });
}
const pub = [["Publié", "VIP Moodle 193.0.0.2 et VIP mail 193.0.0.3, protégés par l’IPS", H.accent4, "FaGlobe"],
  ["Jamais publié", "Port 8443 refusé sur toutes les adresses publiques (règles 801 et 802)", H.accent2, "FaBan"]];
for (let i = 0; i < 2; i++) {
  const x = 0.6 + i * 6.15;
  card(s, x, 4.15, 5.95, 2.3, `publication_${i}`);
  await iconCircle(s, pub[i][3], x + 0.3, 4.45, 0.8, pub[i][2], "FFFFFF", `publication_${i}`);
  txt(s, pub[i][0], { x: x + 1.3, y: 4.45, w: 4.4, h: 0.45, fontSize: 18, bold: true, color: C.text2 });
  txt(s, pub[i][1], { x: x + 1.3, y: 4.95, w: 4.4, h: 1.3, fontSize: 15, color: C.text1 });
}
s.addNotes("Réponse directe à l’incident : même avec le mot de passe volé, l’attaquant n’a pas le code TOTP. Les enseignants à distance passent par le VPN, jamais par une publication.");

// =========================================================== 10. VPN
s = slide("CONTENU", "Mise en œuvre", "Deux tunnels IPsec, chacun réduit au strict nécessaire");
const vpn = [["VPN_CALCUL", "Centre de calcul partenaire", H.accent6, "FaCertificate",
  [["Authentification", "Certificats de la PKI + CRL"], ["Sélecteurs", "48.0.0.10/32 ↔ 10.0.60.10/32"], ["Service", "TCP 22 uniquement"], ["Secours", "VPN_CALCUL_B par le WAN2"]]],
  ["VPN_C2", "Second campus", H.accent4, "FaNetworkWired",
  [["Authentification", "Clé partagée"], ["Mode", "Route-based, 0.0.0.0/0"], ["Usage", "Moodle, scolarité (MFA), salle d’examen"], ["Secours", "VPN_C2_B par le WAN1"]]]];
for (let i = 0; i < 2; i++) {
  const x = 0.6 + i * 6.15;
  card(s, x, 1.45, 5.95, 4.6, `vpn_${i}`);
  await iconCircle(s, vpn[i][3], x + 0.3, 1.7, 0.85, vpn[i][2], "FFFFFF", `vpn_${i}`);
  txt(s, vpn[i][0], { x: x + 1.35, y: 1.7, w: 4.4, h: 0.45, fontSize: 20, bold: true, color: C.text2 });
  txt(s, vpn[i][1], { x: x + 1.35, y: 2.15, w: 4.4, h: 0.38, fontSize: 14, color: C.accent5 });
  vpn[i][4].forEach(([k, v], j) => {
    txt(s, k, { x: x + 0.35, y: 2.95 + j * 0.72, w: 1.9, h: 0.4, fontSize: 14, bold: true, color: C.text2 });
    txt(s, v, { x: x + 2.25, y: 2.95 + j * 0.72, w: 3.5, h: 0.6, fontSize: 14, color: C.text1 });
  });
}
txt(s, "Prouvé : PC-RECH → 10.0.60.10:22 passe ; PC-ENS refusé ; 10.0.60.11 refusé ; certificat révoqué → tunnel refusé.", { x: 0.6, y: 6.3, w: 12.1, h: 0.45, fontSize: 15, color: C.accent1, bold: true });
s.addNotes("Licence d’évaluation : chiffrement 3DES ; en production AES256-GCM et DH 20. La révocation a été testée : le centre de calcul refuse le certificat révoqué (« certificate was revoked »).");

// =========================================================== 11. SOCLE
s = slide("CONTENU", "Mise en œuvre", "Le socle commun garantit disponibilité et traçabilité");
const socle = [["FaSyncAlt", "Haute disponibilité", "Cluster actif-passif F200, heartbeat port5 + port6"],
  ["FaRoute", "Double WAN", "FAI-1 et FAI-2, bascule automatique (testée)"],
  ["FaDatabase", "Annuaire central", "OpenLDAP, LDAPS, groupes mappés aux règles"],
  ["FaCertificate", "PKI interne", "CA Hodan, certificats VPN et administration, CRL"],
  ["FaBell", "SIEM", "rsyslog + 8 règles d’alerte"],
  ["FaHdd", "Sauvegarde", "Configs FortiGate toutes les 4 h, hors pare-feu"]];
for (let i = 0; i < socle.length; i++) {
  const col = i % 3, row = Math.floor(i / 3), x = 0.6 + col * 4.1, y = 1.5 + row * 2.6;
  card(s, x, y, 3.85, 2.3, `socle_${i}`);
  await iconCircle(s, socle[i][0], x + 0.3, y + 0.3, 0.8, H.dk2, "FFFFFF", `socle_${i}`);
  txt(s, socle[i][1], { x: x + 1.3, y: y + 0.42, w: 2.4, h: 0.55, fontSize: 17, bold: true, color: C.text2, valign: "middle" });
  txt(s, socle[i][2], { x: x + 0.3, y: y + 1.3, w: 3.3, h: 0.85, fontSize: 14, color: C.text1 });
}
s.addNotes("Administration durcie : HTTPS sur le port 4443 et SSH uniquement depuis le VLAN IT, verrouillage après 3 échecs, administrateurs authentifiés par l’annuaire avec MFA.");

// =========================================================== 12. VALIDATION (chart)
pres.addSection({ title: "Validation" });
s = slide("SECTION", "Validation", "Validation", "79 tests automatisés, un scénario d’attaque rejoué");
s.addNotes("Transition vers les preuves.");

s = slide("CONTENU", "Validation", "79 tests sur 79 réussis");
card(s, 0.6, 1.45, 3.4, 4.95, "score");
txt(s, "79 / 79", { x: 0.8, y: 1.85, w: 3.0, h: 1.1, fontSize: 54, bold: true, color: C.accent4, fontFace: THEME.headFontFace, align: "center" });
txt(s, "tests réussis", { x: 0.8, y: 2.95, w: 3.0, h: 0.4, fontSize: 16, color: C.text1, align: "center" });
txt(s, "Flux autorisés qui passent, flux interdits refusés et journalisés, VPN, administration, attaque rejouée.", { x: 0.85, y: 3.7, w: 2.9, h: 2.5, fontSize: 14, color: C.accent5 });
const dom = ["Portail, isolation", "Filtrage DNS", "MFA", "Administratif", "Mode examen", "Publication", "VPN recherche", "Campus 2", "Admin, annuaire", "Double WAN", "Exclusion", "Priorité examen", "Incident", "SIEM", "PKI"];
const val = [13, 2, 7, 3, 10, 9, 4, 3, 5, 2, 3, 2, 4, 11, 1];
s.addChart(pres.charts.BAR, [{ name: "Tests réussis", labels: dom, values: val }], {
  x: 4.3, y: 1.35, w: 8.4, h: 5.25, barDir: "bar", chartColors: [H.accent1],
  showTitle: true, title: "Tests réussis par domaine", titleFontSize: 14, titleColor: H.dk2, titleFontFace: "+mj-lt",
  showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 11, dataLabelColor: H.dk1, dataLabelFontFace: "+mn-lt",
  catAxisLabelFontSize: 11, catAxisLabelColor: H.accent5, catAxisLabelFontFace: "+mn-lt", catAxisOrientation: "maxMin",
  valAxisHidden: true, valGridLine: { style: "none" }, catGridLine: { style: "none" }, showLegend: false, barGapWidthPct: 45,
  objectName: "graphique_tests" });
s.addNotes("Les tests ont été rejoués dans un laboratoire qui reproduit la maquette : même adressage, même base de règles, IPsec, annuaire et RADIUS réels. Les preuves (lignes de journal) sont dans le cahier de tests.");

// =========================================================== 13. INCIDENT
s = slide("CONTENU", "Validation", "L’attaque imposée échoue à chaque étape");
const inc = [["FaUserSecret", "Mot de passe volé", "L’étudiant obtient le mot de passe de prof1", "Point de départ", H.accent5],
  ["FaWifi", "Portail étudiant", "Connexion avec le compte prof1", "Refusé · alerte A1", H.accent2],
  ["FaServer", "Scolarité 8443", "Depuis le Wi-Fi étudiant", "Refusé · règle 102", H.accent2],
  ["FaClipboardCheck", "Salle d’examen", "Internet et Moodle pendant l’examen", "Refusé · règle 402", H.accent2]];
s.addShape(pres.shapes.LINE, { x: 1.6, y: 2.25, w: 9.45, h: 0, line: { color: H.accent5, width: 2, dashType: "dash" }, objectName: "frise" });
for (let i = 0; i < inc.length; i++) {
  const x = 0.6 + i * 3.15;
  await iconCircle(s, inc[i][0], x + 0.5, 1.6, 1.3, inc[i][4], "FFFFFF", `incident_${i}`);
  card(s, x, 3.15, 2.9, 2.55, `incident_${i}_carte`);
  txt(s, `${i + 1}. ${inc[i][1]}`, { x: x + 0.2, y: 3.3, w: 2.5, h: 0.45, fontSize: 17, bold: true, color: C.text2 });
  txt(s, inc[i][2], { x: x + 0.2, y: 3.8, w: 2.5, h: 0.9, fontSize: 14, color: C.text1 });
  txt(s, inc[i][3], { x: x + 0.2, y: 4.95, w: 2.5, h: 0.5, fontSize: 15, bold: true, color: i ? C.accent2 : C.accent5 });
}
txt(s, "Chaque tentative laisse une ligne dans le SIEM (utilisateur, adresse source, règle) : la chronologie de l’incident se reconstruit à partir des journaux.", { x: 0.6, y: 6.0, w: 12.1, h: 0.7, fontSize: 15, color: C.accent5 });
s.addNotes("Même authentifié avec son propre compte, l’étudiant ne peut pas joindre la scolarité depuis le VLAN 40. Ce que les journaux ne montrent pas : le courriel d’hameçonnage lui-même, à rechercher dans les journaux de la messagerie.");

// =========================================================== 14. SIEM
s = slide("CONTENU", "Validation", "Huit alertes SIEM, toutes déclenchées");
const al = [["A1", "Compte enseignant vu depuis le VLAN étudiants"], ["A2", "Même compte sur deux sites en moins de 10 min"],
  ["A3", "Plus de 50 refus d’un poste étudiant en 5 min"], ["A4", "Accès à la scolarité hors horaires"],
  ["A5", "Mode examen actif 30 min après la fin"], ["A6", "Connexion administrateur hors horaires"],
  ["A7", "Échecs VPN répétés"], ["A8", "Volume sortant anormal"]];
for (let i = 0; i < al.length; i++) {
  const col = Math.floor(i / 4), row = i % 4, x = 0.6 + col * 6.15, y = 1.5 + row * 1.22;
  card(s, x, y, 5.95, 1.0, `alerte_${i}`);
  s.addShape(pres.shapes.OVAL, { x: x + 0.22, y: y + 0.18, w: 0.64, h: 0.64, fill: { color: i < 5 ? H.accent2 : H.accent3 }, line: { color: i < 5 ? H.accent2 : H.accent3 }, objectName: `alerte_${i}_pastille` });
  txt(s, al[i][0], { x: x + 0.22, y: y + 0.18, w: 0.64, h: 0.64, fontSize: 15, bold: true, color: C.background1, align: "center", valign: "middle" });
  txt(s, al[i][1], { x: x + 1.1, y: y + 0.18, w: 4.6, h: 0.64, fontSize: 15, color: C.text1, valign: "middle" });
}
txt(s, "En rouge : les 5 alertes imposées par le sujet. En orange : les alertes du socle commun.", { x: 0.6, y: 6.4, w: 12.1, h: 0.4, fontSize: 13, color: C.accent5 });
s.addNotes("A1 à A3 sont déclenchées par des actions réelles ; A4 à A8 par le rejeu de journaux horodatés, car elles dépendent de l’heure ou du volume.");

// =========================================================== 15. LEÇONS
s = slide("CONTENU", "Validation", "Les tests ont révélé trois erreurs, corrigées avant la remise");
const err = [["FaNetworkWired", "Adressage WAN", "En /25, les sites distants semblaient directement connectés : découpage en /26 et /27"],
  ["FaBell", "Collecte syslog", "Le champ date= des journaux FortiGate était perdu : modèle rsyslog corrigé"],
  ["FaCertificate", "PKI", "Ordre du nom des certificats et CRL incomplète : identités IPsec et révocation corrigées"]];
for (let i = 0; i < err.length; i++) {
  const y = 1.5 + i * 1.35;
  card(s, 0.6, y, 7.3, 1.15, `erreur_${i}`);
  await iconCircle(s, err[i][0], 0.82, y + 0.2, 0.75, H.accent3, "FFFFFF", `erreur_${i}`);
  txt(s, err[i][1], { x: 1.8, y: y + 0.12, w: 5.9, h: 0.4, fontSize: 16, bold: true, color: C.text2 });
  txt(s, err[i][2], { x: 1.8, y: y + 0.5, w: 5.9, h: 0.62, fontSize: 14, color: C.text1 });
}
card(s, 8.25, 1.5, 4.45, 3.85, "limites", "FFF4E5");
txt(s, "À valider sur la maquette", { x: 8.5, y: 1.7, w: 4.0, h: 0.45, fontSize: 17, bold: true, color: C.text2 });
txt(s, [
  { text: "Syntaxe FortiOS selon la version", options: { bullet: true, breakLine: true } },
  { text: "Bascule HA", options: { bullet: true, breakLine: true } },
  { text: "IPS et FortiGuard (licence)", options: { bullet: true, breakLine: true } },
  { text: "Tunnels de secours", options: { bullet: true } }], { x: 8.5, y: 2.25, w: 4.0, h: 2.9, fontSize: 15, color: C.text1, paraSpaceAfter: 8 });
txt(s, "Tester tôt a évité de livrer une maquette où les tunnels ne montaient pas.", { x: 0.6, y: 5.75, w: 12.1, h: 0.45, fontSize: 15, italic: true, color: C.accent1 });
s.addNotes("Points honnêtes : le laboratoire valide la logique ; certains éléments propres au FortiGate (HA, IPS, FortiGuard) se valident sur la maquette GNS3.");

// =========================================================== 16. CONCLUSION
pres.addSection({ title: "Conclusion" });
s = slide("TITRE", "Conclusion", "Un campus cloisonné, tracé et prouvé", "Chaque faiblesse de l’existant a sa correction, et chaque correction sa preuve");
const concl = [["7", "zones cloisonnées"], ["79/79", "tests réussis"], ["8", "alertes SIEM"]];
for (let i = 0; i < 3; i++) {
  txt(s, concl[i][0], { x: 0.8 + i * 2.9, y: 5.0, w: 2.6, h: 0.8, fontSize: 40, bold: true, color: C.accent3, fontFace: THEME.headFontFace });
  txt(s, concl[i][1], { x: 0.8 + i * 2.9, y: 5.8, w: 2.6, h: 0.4, fontSize: 14, color: C.background2 });
}
await iconCircle(s, "FaCheckCircle", 9.9, 2.0, 2.6, H.accent4, "FFFFFF", "validation");
txt(s, "Démonstration en direct · Questions", { x: 9.4, y: 4.85, w: 3.6, h: 0.4, fontSize: 16, color: C.background2, align: "center", bold: true });
s.addNotes("Conclusion puis démonstration des 3 tests imposés par l’enseignant. Tests prêts : PC-ETU1 → SRV-SCOL refusé (102) ; mode examen activé puis désactivé (402) ; PC-EXT → 193.0.0.2:8443 refusé (801).");

await pres.writeFile({ fileName: OUT });
await applyTheme(OUT, THEME);
console.log("écrit", OUT);
})().catch(e => { console.error(e); process.exit(1); });
