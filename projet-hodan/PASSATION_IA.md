# Passation du projet — Université Hodan (M2 Sécurité Réseau, sujet n° 3)

> **À l'IA qui reprend ce projet** : ce document résume tout ce qui a été fait, les choix
> retenus, les fichiers, la façon de tout régénérer et les pièges déjà rencontrés.
> Lis-le en entier avant de modifier quoi que ce soit. L'utilisateur écrit en français,
> souvent de façon brève : réponds en français simple, phrases courtes.

- Dépôt : `obssieh-hash/uediaefgzeaf-egferzufgezifzehu-` — branche **`claude/quirky-mayer-kavzqf`**
- Dossier du projet : `projet-hodan/` (le reste du dépôt contient d'autres travaux sans rapport : logos de banques)
- Énoncés d'origine (PDF fournis par l'utilisateur, **non présents dans le dépôt**) :
  « M2_Projet_Groupe_3_Universite_Hodan.pdf » et « M2_Projet_Groupe_0_CONSIGNES_COMMUNES_GNS3.pdf ».
  Leur contenu essentiel est résumé en section 1.

---

## 1. Le sujet (résumé des énoncés)

**Contexte** : université de 4 000 étudiants (BYOD), 200 enseignants, 60 administratifs ; Moodle,
messagerie, système de scolarité ; examens en ligne ; VPN vers un centre de calcul partenaire ;
un second campus. Existant : un seul SSID avec mot de passe affiché, Moodle + scolarité dans le
VLAN administratif, pas de portail captif, salles d'examen sur le réseau étudiant, un compte
enseignant volé par hameçonnage a servi à modifier des notes.

**Exigences obligatoires**
1. Populations isolées : ÉTUDIANTS, ENSEIGNANTS, ADMINISTRATIF, SALLES-EXAMEN + SERVEURS, DMZ, IT.
2. Portail captif étudiant (comptes nominatifs), isolation client, étudiants → Internet + Moodle seulement.
3. Mode examen activable (planification), salles → plateforme d'examen seulement ; montrer activation/désactivation.
4. Moodle et mail publiés par VIP ; scolarité jamais publiée, accessible aux administratifs et enseignants sur un port précis (8443).
5. VPN IPsec vers le centre de calcul : seuls les postes recherche, une adresse, un port.
6. Filtrage web et DNS pour les étudiants, journal des refus.
7. MFA enseignants pour la scolarité ; journalisation des connexions à la scolarité.
8. Scénario d'attaque à rejouer (mot de passe enseignant volé, tentative depuis le Wi-Fi étudiant, puis contournement du mode examen) et prouver l'échec par les journaux.

**Exigences avancées** : exclusion d'un étudiant en < 5 min ; priorité du trafic d'examen ;
second campus en IPsec avec le même mode examen piloté depuis le siège ; détection SIEM d'un
même compte enseignant sur deux sites en < 10 min.

**Alertes SIEM imposées** : compte enseignant depuis le VLAN étudiants ; même compte sur 2 sites
< 10 min ; > 50 refus d'un poste étudiant en 5 min ; accès scolarité hors horaires ; mode examen
encore actif 30 min après la fin.

**Socle commun (consignes communes)** : HA actif-passif, double WAN avec bascule, annuaire central
(admins et VPN authentifiés par l'annuaire, MFA), PKI interne (révocation testée), SIEM avec ≥ 5
alertes, sauvegarde automatisée, IPS sur un service publié + filtrage web/DNS. Pénalités : règle
all→all, refus implicite non journalisé, administration depuis Internet. Livrables L1 (dossier
40-60 p.), L2 (maquette), L3 (≥ 40 tests), L4 (incident), L4 bis (audit croisé), L5 (soutenance).
Règle du cours : pas de commandes dans le dossier L1 (tableaux de valeurs) — l'utilisateur a
quand même demandé les commandes : elles sont en **annexes** du rapport.

**Plan d'adressage imposé** : Internet 193.0.0.0/24 et 172.0.0.0/24 (VIP Moodle 193.0.0.2, VIP
mail 193.0.0.3, campus 2 172.0.0.40, centre de calcul 193.0.0.90) ; DMZ 60.0.0.0/24 (Moodle .10,
mail .11) ; VLAN 10 10.0.0.0/24 (SCOL .10, EXAM .20) ; VLAN 20 20.0.0.0/24 (LDAP .5, CA .6,
SIEM .7) ; VLAN 30, 35, 40 (40.0.0.0/22), 45, 48 ; campus 2 10.0.50.0/24 + 10.0.51.0/24 ;
centre de calcul 10.0.60.0/24 (nœud .10).

---

## 2. Demandes et préférences de l'utilisateur (historique)

1. Schéma de topologie + IP de chaque appareil + configuration complète + vérification + commandes testées.
2. Rapport **Word** + commandes **séparées par équipement** ; FortiGate appelés **« F200 »** ;
   routeurs **Cisco 3745** (et non c7200).
3. « Le topologie du projet » → projet **GNS3** importable (`.gns3project`).
4. « L'image de topologie est mal faite » → refaite en vrai schéma réseau avec icônes (`topologie_projet.png`).
5. « Le rapport n'est pas professionnel » + photos des équipements + table des matières + bibliographie
   → rapport refait (83 pages). Les « photos » sont des **illustrations dessinées** (SVG), pas de vraies photos.
6. Demande actuelle : ce document de passation.

Le style attendu : professionnel, propre, séparé par équipement, en français.

---

## 3. État d'avancement

| Élément | État | Emplacement |
|---|---|---|
| Schéma AVANT / APRÈS | fait | `topologie/topologie_avant.png`, `topologie/topologie_projet.png` (= `topologie_apres.png`) |
| Configurations de chaque équipement | fait | `configs/` |
| Commandes séparées par équipement (config + vérification) | fait | `commandes/01…15_*.txt` |
| Projet GNS3 portable | fait, validé contre les schémas GNS3 2.2 (pas ouvert dans l'IHM GNS3) | `gns3/Universite_Hodan.gns3project` |
| Labo de validation + 79 tests | fait : **79 / 79 PASS** | `lab/`, `preuves/resultats_tests.txt` |
| Rapport Word professionnel (83 p.) | fait, validé (XSD) | `rapport/Rapport_Projet3_Universite_Hodan.docx` |
| README technique | fait | `README.md` |
| Noms des membres du groupe | **à remplir par l'utilisateur** (page de garde) | — |

---

## 4. Architecture retenue

### Équipements (33 nœuds GNS3, 38 câbles)
- **FAI-1, FAI-2** : Cisco 3745 (Dynamips), slot0 GT96100-FE (Fa0/0, Fa0/1), NM-1FE-TX en slot1 (Fa1/0) et slot2 (Fa2/0, FAI-1 seulement).
- **FG-CAMPUS-A / B** : FortiGate F200 (FortiGate-VM dans GNS3), cluster HA a-p (priorité 200 / 100), heartbeat port5 + port6.
- **FG-CAMPUS2**, **FG-CALCUL** : FortiGate F200.
- **SW-CŒUR** : IOSvL2 (Gi0/0–Gi3/3), ports VLAN 40 en `switchport protected`.
- Switchs intégrés GNS3 : SW-WAN1, SW-WAN2, SW-DMZ, SW-SALLES, SW-C2, SW-CALC.
- Serveurs Debian : SRV-SCOL, SRV-EXAM, SRV-LDAP (+RADIUS), SRV-CA, SRV-SIEM, SRV-MOODLE, SRV-MAIL, NŒUD-CALCUL, NŒUD-2.
- Postes : VM (PC-EXT, PC-ETU1, PC-ENS, PC-RECH) et VPCS (PC-ETU2/3, PC-ADM, PC-ADM-IT, PC-SALLE, PC-C2, PC-C2-SALLE).

### Adressage (les /24 imposés ont été découpés — voir bug n° 1)
| Segment | Réseau | Adresses |
|---|---|---|
| WAN1 campus ↔ FAI-1 | 193.0.0.0/26 | FAI-1 Fa0/0 .62 · FG port1 .1 · VIP .2 / .3 |
| WAN2 campus ↔ FAI-2 | 172.0.0.0/27 | FAI-2 Fa0/0 .30 · FG port2 .1 |
| Centre de calcul ↔ FAI-1 | 193.0.0.88/29 | FAI-1 Fa0/1 .94 · FG-CALCUL .90 |
| Campus 2 ↔ FAI-2 | 172.0.0.32/28 | FAI-2 Fa0/1 .46 · FG-CAMPUS2 .40 |
| Backbone | 100.64.0.0/30 | FAI-1 Fa1/0 .1 · FAI-2 Fa1/0 .2 |
| Internet / PC-EXT | 8.8.8.0/24 | FAI-1 Fa2/0 .1 · PC-EXT 8.8.8.8 |
| VLAN 10/20/30/35/45/48, DMZ | cf. énoncé | passerelle **.254** sur FG (VLAN 40 : 40.0.3.254/22) |
| Campus 2 | 10.0.50.0/24 (VLAN 50), 10.0.51.0/24 (VLAN 51 salle) | passerelles .254 |
| Calcul | 10.0.60.0/24 | .254, nœuds .10 et .11 |

FG-CAMPUS : port1 WAN1, port2 WAN2, port3 trunk VLAN, port4 DMZ, port5/6 HA. Admin HTTPS sur **4443**, seulement depuis le VLAN 20.

### Base de règles FG-CAMPUS-A (numéros utilisés partout : config, labo, rapport)
101 isolation ETU→ETU (refus) · 102 ETU→SCOL (refus) · 103 ETU→Moodle · 104 ETU→Internet ·
201 ENS→SCOL 8443 (GRP_ENS, MFA) · 202 ENS→Moodle/mail · 203 ENS→Internet ·
301 ADM→SCOL (GRP_ADM) · 302 · 303 · 401 SALLES→EXAM (always) · **402 SALLES mode examen refus (SCH_EXAMEN)** ·
403 SALLES→Moodle hors examen · 404 SALLES→Internet hors examen · 501 RECH→CALCUL TCP22 · 502 ·
601 C2→Moodle · 602 C2→SCOL (GRP_ENS) · 603 C2→SIEM/LDAP · 701 DMZ→LDAPS · 702 →SIEM · 703 MAJ ·
704 IT→serveurs · 801 Internet 8443 refus · 802 Internet→SCOL refus · 803 VIP Moodle (IPS) · 804 VIP mail (IPS) ·
refus implicite journalisé (`fwpolicy-implicit-log`).

### Choix clés
- **Mode examen** : planifications `SCH_EXAMEN` (08:00-12:00) et `SCH_HORS_EXAMEN` (groupe) ; règle 402 refus pendant l'examen, 403/404 avec `schedule-timeout`.
- **Campus 2 piloté depuis le siège** : la salle VLAN 51 envoie tout dans le tunnel (`config router policy`), FG-CAMPUS applique les mêmes règles 401-404.
- **MFA** : FreeRADIUS (LDAP + module `totp`), l'enseignant tape `motdepasse` + code à 6 chiffres ; le RADIUS renvoie `Fortinet-Group-Name=GRP_ENS`. Secret TOTP dans l'attribut LDAP `hodanTotpSecret` (schéma maison).
- **Annuaire** : OpenLDAP, overlay memberOf, LDAPS avec certificat de la PKI, ACL (secret TOTP lisible seulement par `cn=radius`).
- **Exclusion < 5 min** : retrait de GRP_ETU + déconnexion immédiate (SSH `diagnose firewall auth clear` dans le script réel).
- **VPN** : VPN_C2 (PSK, 0/0 route-based, secours VPN_C2_B sur WAN1) ; VPN_CALCUL (certificats + CRL, 48.0.0.10/32 ↔ 10.0.60.10/32 TCP 22, secours VPN_CALCUL_B). Licence d'éval = chiffrement faible (3DES) ; production AES256-GCM indiquée dans le rapport.
- **Double WAN** : deux routes par défaut même distance, priorités 1 et 20 + link-monitor.
- **SIEM** : rsyslog + `siem_alertes.py` (8 alertes A1-A8 : les 5 imposées + admin hors horaires, échecs VPN, volume sortant).

Comptes de démo : `configs/serveurs/ldap/README_comptes.txt` (mots de passe « ChangeMe-… » à changer).

---

## 5. Fichiers et rôle

```
projet-hodan/
├── README.md                 doc technique (adressage, commandes de vérification, résultats)
├── PASSATION_IA.md           ce document
├── configs/                  configs sources : FAI-1/2, FG-*.conf, switchs, VPCS, serveurs/ (pki, ldap, radius, siem, scripts, services)
├── commandes/                un fichier par équipement (config + vérification) — GÉNÉRÉ par rapport/gen_commandes.py
├── topologie/                schema_topologie.py -> topologie_projet.svg/.png (schéma principal) ; avant/après (graphviz)
├── gns3/                     gen_gns3.py -> Universite_Hodan.gns3project (+ IMPORT_GNS3.md)
├── lab/                      labo de validation (namespaces Linux) + tests.sh
├── preuves/                  résultats des tests, alertes SIEM, journaux de l'incident
└── rapport/                  build_rapport.js, illustrations.py, paginer.py, finaliser.py -> Rapport_Projet3_Universite_Hodan.docx
```
**Source de vérité** : `configs/`. Après toute modification de `configs/`, régénérer `commandes/` puis le rapport.

---

## 6. Régénérer

### Commandes par équipement
```bash
python3 projet-hodan/rapport/gen_commandes.py
```
### Schéma de topologie (nécessite `rsvg-convert`, paquet librsvg2-bin)
```bash
python3 projet-hodan/topologie/schema_topologie.py && cp projet-hodan/topologie/topologie_projet.png projet-hodan/topologie/topologie_apres.png
```
### Projet GNS3 (nécessite graphviz pour l'image)
```bash
python3 projet-hodan/gns3/gen_gns3.py
```
### Rapport Word (node `docx` + LibreOffice + poppler) — deux passes pour la pagination
```bash
cd projet-hodan/rapport
python3 illustrations.py
node build_rapport.js && python3 finaliser.py Rapport_Projet3_Universite_Hodan.docx
python3 paginer.py Rapport_Projet3_Universite_Hodan.docx pages.json
node build_rapport.js pages.json && python3 finaliser.py Rapport_Projet3_Universite_Hodan.docx
```
### Labo et tests (root, Linux)
Paquets : `iproute2 nftables conntrack strongswan-swanctl libcharon-extra-plugins slapd ldap-utils freeradius freeradius-ldap freeradius-utils rsyslog dnsmasq-base iperf3 bind9-dnsutils netcat-openbsd curl`.
```bash
sudo RUN=/tmp/hodan-lab ./projet-hodan/lab/lab_up.sh > /tmp/lab_up.log 2>&1
sudo RUN=/tmp/hodan-lab ./projet-hodan/lab/tests.sh
sudo ./projet-hodan/lab/lab_down.sh
```
Durée : ~1 min pour monter le labo, ~4 min pour les tests. Résultat attendu : `TOTAL : 79 PASS / 0 FAIL`.

---

## 7. Comment fonctionne le labo (et ses contraintes)

Le conteneur de test n'avait **ni bridge, ni VLAN, ni XFRM** dans le noyau, seulement veth, nftables, tc, TUN, VXLAN. Donc :
- chaque équipement = un namespace ; chaque poste a **son propre lien veth** vers le pare-feu (« un port de VLAN = un lien »), avec proxy-ARP côté pare-feu ;
- les FortiGate sont émulés par **nftables** (`lab/fg_campus.nft`, `fgc2.nft`, `fgcalc.nft`), mêmes numéros de règles, journaux via `log prefix "FGT=<dev> p=<id>"` (`sysctl net.netfilter.nf_log_all_netns=1`) convertis au format FortiGate par `fgt_logger.py` ;
- le mode examen = `meta hour` nftables (`mode_examen_lab.sh on|off`) + `conntrack -D` + `tc tbf` 20 Mbit/s pour le shaping ;
- IPsec = **strongSwan avec kernel-libipsec** (ESP en espace utilisateur sur TUN `ipsec0`), un charon par namespace avec `/run` privé ;
- portail captif émulé par `portail.py` (LDAPS / RADIUS → sets nftables `auth_etu`, `auth_ens`, `auth_adm`) ;
- OpenLDAP, FreeRADIUS, rsyslog, PKI = **vrais logiciels** avec les fichiers livrés dans `configs/` ;
- une règle « intra-VLAN accept » (vlan10, vlan20) existe **seulement dans le labo** (en réel ce trafic est commuté).

---

## 8. Bugs déjà trouvés et corrigés (ne pas les réintroduire)

1. **Adressage** : en /25, 172.0.0.40 et 193.0.0.90 tombaient dans les WAN du campus (route connectée) → WAN1 /26, WAN2 /27, sites distants /29 et /28.
2. **rsyslog** : template `parhote` défini après usage ; et `%msg%` perdait `date=` des logs FortiGate → `%rawmsg-after-pri%`.
3. **PKI** : `[pol]` doit lister `organizationName` avant `commonName` (sinon DN « CN=…, O=… » et identités IPsec non reconnues) ; la CRL doit avoir `authorityKeyIdentifier` (`crl_extensions`).
4. **strongSwan / libipsec** : chemin de socket vici < 108 caractères (`/tmp/hl/`) ; `routing_table = 0` + supprimer la table 220 et les routes 0/1, 128/1 qu'il ajoute, sinon tout le trafic part dans le tunnel ; `filelog` avec `flush_line = yes` ; révocation : `swanctl --flush-certs` puis `--load-creds --clear`.
5. **Tests** : `curl` utilisait le proxy HTTPS de l'environnement → `unset https_proxy …` dans `tests.sh`.
6. **docx-js** : tous les signets ont `w:id="1"` → `finaliser.py` les renumérote ; l'ordre des bordures de paragraphe/cellule doit être haut, gauche, bas, droite (sinon XSD invalide) ; la table des matières est **statique**, remplie par `paginer.py` (rendu LibreOffice) — une 2e passe est obligatoire ; les listes numérotées doivent utiliser des `instance` différentes pour redémarrer à 1.
7. **GNS3** : `NODE` est un mot réservé de graphviz ; ports c3745 = (adapter = slot, port).

---

## 9. Non testé / limites (à dire honnêtement à l'utilisateur)

- La **syntaxe FortiOS** n'a jamais été exécutée sur un vrai FortiGate (structure vérifiée seulement). Points à vérifier : `set timezone ?`, `set proposal ?` (licence d'éval), IDs de catégories web/applicatives (`set category ?`).
- **HA FortiGate** (bascule, synchro des sessions), vraie page du portail captif, **IPS** et **FortiGuard** (licence), tunnels de secours, `switchport protected` sur IOSvL2, scripts contre l'API/SSH d'un vrai FortiGate.
- Le `.gns3project` est validé contre les schémas GNS3 2.2 mais **pas ouvert dans l'interface GNS3** ; les images (c3745, FortiGate, IOSvL2, Debian) ne sont pas incluses.
- Les illustrations des équipements du rapport sont des **dessins**, pas des photos.
- A4 à A8 du SIEM sont démontrées par **rejeu de journaux horodatés** (dépendent de l'heure/volume) ; A1-A3 par des actions réelles.

---

## 10. Prochaines étapes possibles

- Remplir les noms des membres (page de garde du rapport).
- Version « L1 officielle » du dossier **sans les annexes de commandes** (règle du cours) et version de travail avec.
- Cahier de tests séparé (L3, 8-15 pages) et rapport d'incident séparé (L4) à partir de `preuves/`.
- Support de soutenance (L5, 15 min) et trame d'audit croisé (L4 bis).
- Remplacer les illustrations par de vraies photos si l'utilisateur en fournit.
- Après l'import GNS3 chez l'utilisateur : corriger les écarts de syntaxe FortiOS qu'il remontera.
