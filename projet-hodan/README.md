# Projet 3 — Université Hodan (M2 Sécurité Réseau) — maquette GNS3

Campus BYOD, portail captif, mode examen, VPN recherche, second campus, SIEM.

| Schéma | Fichier |
|---|---|
| Topologie **APRÈS** (cible) | [`topologie/topologie_apres.png`](topologie/topologie_apres.png) (source : `.dot`) |
| Topologie **AVANT** (existant audité) | [`topologie/topologie_avant.png`](topologie/topologie_avant.png) |

Résultat du labo de validation : **79 tests, 79 PASS** → [`preuves/resultats_tests.txt`](preuves/resultats_tests.txt)

---

## 1. Plan d'adressage complet

### Internet simulé et liens WAN
| Lien / segment | Réseau | Adresses |
|---|---|---|
| WAN1 campus ↔ FAI-1 (SW-WAN1) | 193.0.0.0/26 | FAI-1 Fa0/0 **.62** · FG-CAMPUS port1 **.1** · VIP Moodle **.2** · VIP Mail **.3** |
| WAN2 campus ↔ FAI-2 (SW-WAN2) | 172.0.0.0/27 | FAI-2 Fa0/0 **.30** · FG-CAMPUS port2 **.1** |
| Centre de calcul ↔ FAI-1 | 193.0.0.88/29 | FAI-1 Fa0/1 **.94** · FG-CALCUL port1 **.90** |
| Campus 2 ↔ FAI-2 | 172.0.0.32/28 | FAI-2 Fa0/1 **.46** · FG-CAMPUS2 port1 **.40** |
| Backbone FAI-1 ↔ FAI-2 | 100.64.0.0/30 | FAI-1 .1 · FAI-2 .2 |
| « Internet » / PC-EXT | 8.8.8.0/24 | FAI-1 Fa1/1 .1 · PC-EXT **8.8.8.8** (web + DNS + client externe) |

> Les /24 imposés (193.0.0.0/24, 172.0.0.0/24) sont découpés : en /25 les adresses 193.0.0.90 et
> 172.0.0.40 tombaient dans le réseau WAN du campus et le FortiGate les croyait directement
> connectées (erreur détectée par le labo, voir §5).

### Campus principal (FG-CAMPUS-A/B, port3 = trunk vers SW-CŒUR)
| VLAN / zone | Réseau | Passerelle | Postes / serveurs |
|---|---|---|---|
| VLAN 10 SERVEURS | 10.0.0.0/24 | 10.0.0.254 | SRV-SCOL .10 (8443) · SRV-EXAM .20 (443) |
| VLAN 20 IT | 20.0.0.0/24 | 20.0.0.254 | SRV-LDAP+RADIUS .5 · SRV-CA .6 · SRV-SIEM .7 · PC-ADM-IT .10 |
| VLAN 30 ENSEIGNANTS | 30.0.0.0/24 | 30.0.0.254 | PC-ENS .10 (DHCP .50–.200) |
| VLAN 35 ADMINISTRATIF | 35.0.0.0/24 | 35.0.0.254 | PC-ADM .10 (DHCP .50–.200) |
| VLAN 40 ÉTUDIANTS BYOD | 40.0.0.0/22 | 40.0.3.254 | PC-ETU1 .0.11 · ETU2 .0.12 · ETU3 .0.13 (DHCP 40.0.0.10–40.0.3.200) |
| VLAN 45 SALLES-EXAMEN | 45.0.0.0/24 | 45.0.0.254 | PC-SALLE .10 |
| VLAN 48 RECHERCHE | 48.0.0.0/24 | 48.0.0.254 | PC-RECH .10 |
| DMZ (port4, SW-DMZ) | 60.0.0.0/24 | 60.0.0.254 | SRV-MOODLE .10 · SRV-MAIL .11 |
| HA heartbeat | port5 ↔ port5, port6 ↔ port6 | — | câbles directs A ↔ B |

### Campus 2 et centre de calcul
| Zone | Réseau | Passerelle | Postes |
|---|---|---|---|
| Campus 2 VLAN 50 | 10.0.50.0/24 | 10.0.50.254 | PC-C2 .10 |
| Campus 2 VLAN 51 (salle examen) | 10.0.51.0/24 | 10.0.51.254 | PC-C2-SALLE .10 |
| Centre de calcul | 10.0.60.0/24 | 10.0.60.254 | NŒUD-CALCUL .10 · NŒUD-2 .11 |

### Tunnels IPsec
| Tunnel | Extrémités | Auth | Sélecteurs |
|---|---|---|---|
| VPN_C2 (principal WAN2) / VPN_C2_B (secours WAN1) | 172.0.0.1 / 193.0.0.1 ↔ 172.0.0.40 | PSK | 0.0.0.0/0 (route-based) |
| VPN_CALCUL / VPN_CALCUL_B | 193.0.0.1 / 172.0.0.1 ↔ 193.0.0.90 | **certificats PKI Hodan** | 48.0.0.10/32 ↔ 10.0.60.10/32, TCP 22 |

---

## 2. Configurations (une par équipement)

| Équipement | Fichier |
|---|---|
| FAI-1, FAI-2 (Cisco c7200) | `configs/FAI-1.txt`, `configs/FAI-2.txt` |
| FG-CAMPUS-A (primaire HA) | `configs/FG-CAMPUS-A.conf` — **config complète** : VLAN, DHCP, objets, VIP, double WAN, LDAP/RADIUS, portail captif, planifications examen, filtrage web/DNS/applicatif, IPS, shaping, IPsec, 30 règles, syslog, HA |
| FG-CAMPUS-B (secondaire HA) | `configs/FG-CAMPUS-B.conf` (nom + HA, le reste est synchronisé) |
| FG-CAMPUS2 | `configs/FG-CAMPUS2.conf` |
| FG-CALCUL | `configs/FG-CALCUL.conf` |
| SW-CŒUR | `configs/SW-COEUR_IOSvL2.txt` (recommandé : `switchport protected`) ou `configs/SW-COEUR_switch-GNS3.txt` |
| SW-SALLES, SW-C2, SW-DMZ, SW-WAN1/2, SW-CALC + câblage | `configs/SWITCHS_GNS3_autres.txt` |
| Postes VPCS et IP des serveurs | `configs/VPCS_postes.txt` |
| SRV-CA (PKI) | `configs/serveurs/pki/pki_hodan.sh` |
| SRV-LDAP (OpenLDAP + LDAPS) | `configs/serveurs/ldap/*.ldif`, `install_ldap.sh`, `README_comptes.txt` |
| SRV-LDAP (FreeRADIUS, MFA TOTP) | `configs/serveurs/radius/*`, `install_radius.sh` |
| SRV-SIEM (rsyslog + 8 alertes) | `configs/serveurs/siem/*`, `install_siem.sh` |
| Moodle / Mail / Scol / Exam / PC-EXT | `configs/serveurs/services/services_metier.sh` |
| Exploitation | `configs/serveurs/scripts/` : `exclure_etudiant.sh`, `sauvegarde_fortigate.sh`, `mode_examen.sh` |

### Ordre de mise en place dans GNS3
1. Câbler selon `SWITCHS_GNS3_autres.txt` + schéma, configurer FAI-1/FAI-2 et les switchs.
2. SRV-CA : `./pki_hodan.sh init` → distribuer `ca-hodan.crt`, `SRV-LDAP.*`, `FG-*.p12`.
3. SRV-LDAP : `install_ldap.sh` puis `install_radius.sh`. SRV-SIEM : `install_siem.sh`.
4. FG-CAMPUS-A : importer la CA (`CA_Cert_1`) et `FG-CAMPUS-VPN.p12`, coller `FG-CAMPUS-A.conf` section par section (HA en dernier).
5. FG-CAMPUS-B : `FG-CAMPUS-B.conf` → le cluster se forme. Puis FG-CAMPUS2, FG-CALCUL.
6. Serveurs métier (`services_metier.sh`), postes (`VPCS_postes.txt`).

---

## 3. Commandes de vérification dans GNS3

### FortiGate (FG-CAMPUS)
```
get system interface physical
get router info routing-table all
diagnose sys link-monitor status
get system ha status
diagnose sys ha checksum cluster
diagnose vpn ike gateway list
get vpn ipsec tunnel summary
diagnose vpn tunnel list name VPN_CALCUL
diagnose firewall auth list
diagnose test authserver ldap SRV-LDAP etu1 Etu1-Hodan!
diagnose test authserver radius SRV-RADIUS-MFA pap prof1 Prof1-Hodan!<CODE_TOTP>
show firewall policy 402
diagnose firewall iprope list 100004
execute log filter category 0
execute log filter field policyid 102
execute log display
diagnose sniffer packet any 'host 10.0.0.10 and port 8443' 4
diagnose debug flow filter addr 40.0.0.11
diagnose debug flow trace start 10
diagnose debug enable
execute ping-options source 20.0.0.254
execute ping 20.0.0.7
```
Bascule HA : `execute ha failover set 1` (sur le primaire) puis `execute ha failover unset 1`.
Bascule WAN : « Suspend link » FAI-1 ↔ SW-WAN1 dans GNS3, puis `diagnose sys link-monitor status`.

### Cisco FAI
```
show ip interface brief
show ip route
ping 193.0.0.1
ping 172.0.0.40
```

### Switch IOSvL2
```
show vlan brief
show interfaces trunk
show interfaces GigabitEthernet2/3 switchport
```

### Postes (VPCS / Linux)
```
show ip
ping 40.0.3.254
curl -k https://moodle.hodan.edu/
nc -zv 10.0.0.10 8443
ssh user@10.0.60.10
dig casino.test
```

### Serveurs
```
ldapsearch -x -H ldaps://20.0.0.5 -D cn=fortigate,ou=services,dc=hodan,dc=edu -W -b dc=hodan,dc=edu uid=prof1 memberOf
radtest prof1 'Prof1-Hodan!123456' 127.0.0.1 0 testing123
freeradius -XC
rsyslogd -N1
tail -f /var/log/hodan/fortigate.log /var/log/hodan/alertes.log
openssl verify -CAfile pki/certs/ca-hodan.crt pki/certs/FG-CAMPUS-VPN.crt
openssl crl -in pki/crl/hodan.crl -noout -text
```

---

## 4. Labo de validation (fait tourner dans un conteneur Linux)

Les FortiGate-VM ne peuvent pas tourner dans l'environnement de test : le labo reproduit
**chaque équipement par un namespace réseau Linux** et vérifie la *logique* de la maquette :

| Élément GNS3 | Dans le labo | Réel ou émulé |
|---|---|---|
| Adressage, routage, NAT, VIP, double WAN | iproute2 + nftables | réel (même plan d'adressage) |
| Base de règles FortiGate | `lab/fg_campus.nft`, `fgc2.nft`, `fgcalc.nft` (mêmes numéros de règles) | traduction |
| Mode examen (`SCH_EXAMEN`) | `meta hour` nftables + coupure des sessions | traduction |
| IPsec C2 (PSK) et CALCUL (certificats + CRL) | strongSwan IKEv2 + ESP (kernel-libipsec) | **réel** |
| PKI | `pki_hodan.sh` livré | **réel** |
| Annuaire | OpenLDAP avec les LDIF livrés, LDAPS | **réel** |
| MFA enseignants | FreeRADIUS avec les fichiers livrés (LDAP + TOTP) | **réel** |
| Portail captif / auth pare-feu | `lab/portail.py` (LDAPS / RADIUS → set nftables) | émulé |
| Filtrage DNS | dnsmasq (liste DNS_BLOCK_ETU) | émulé |
| Shaping examen | tc tbf 20 Mbit/s | émulé |
| Journaux FortiGate → SIEM | `lab/fgt_logger.py` (format clé=valeur FortiGate) → rsyslog livré → `siem_alertes.py` livré | émulé + réel |

Lancer (root) :
```bash
sudo RUN=/tmp/hodan-lab ./lab/lab_up.sh
```
```bash
sudo RUN=/tmp/hodan-lab ./lab/tests.sh
```
```bash
sudo ./lab/lab_down.sh
```
Paquets : `iproute2 nftables conntrack strongswan-swanctl libcharon-extra-plugins slapd ldap-utils freeradius freeradius-ldap freeradius-utils rsyslog dnsmasq-base iperf3 bind9-dnsutils netcat-openbsd curl`.

### Résultat : 79 / 79 PASS ([détail](preuves/resultats_tests.txt))
| Section | Tests | Exemples |
|---|---|---|
| A. Portail captif + isolation | 13 | non authentifié → rien sauf portail ; ETU1→ETU2 refusé (règle 101) ; ETU→SCOL refusé (102) |
| B. Filtrage DNS | 2 | casino.test → page de blocage + ligne `subtype="dns" action="block"` |
| C. MFA enseignants | 7 | mot de passe seul refusé, mauvais TOTP refusé, bon TOTP → SCOL 8443 OK (201, `user="prof1"`) |
| D. Administratif | 3 | adm1 → SCOL OK ; compte étudiant refusé |
| E. Mode examen (2 campus) | 10 | activé : SALLE → EXAM seul ; Internet/Moodle refusés (402) ; C2-SALLE idem ; désactivé : Internet OK |
| F. Publication | 9 | VIP Moodle/Mail OK ; 8443 refusé sur toutes les IP publiques et journalisé ; admin FG non joignable d'Internet |
| G. VPN recherche | 4 | RECH → 10.0.60.10:22 OK ; ENS → refusé ; RECH → 10.0.60.11 refusé ; compteurs ESP |
| H. Campus 2 | 3 | Moodle via tunnel ; SCOL sans identité refusé |
| I–J. Admin, annuaire | 5 | ACL : un étudiant ne lit pas le secret TOTP |
| K. Double WAN | 2 | lien FAI-1 coupé → sortie NAT 172.0.0.1, retour sur 193.0.0.1 |
| L. Exclusion | 3 | etu3 coupé en **0,14 s** (< 5 min) et ne peut plus se ré-authentifier |
| M. Priorité examen | 2 | étudiants bridés à ~19 Mbit/s, examen non bridé |
| N. Incident rejoué | 4 | voir [`preuves/journal_incident.txt`](preuves/journal_incident.txt) |
| O. SIEM | 11 | 8 alertes déclenchées ([`preuves/alertes_siem.txt`](preuves/alertes_siem.txt)) ; journal MFA ; refus implicite journalisé |
| P. PKI | 1 | certificat révoqué → `certificate was revoked … key compromise`, tunnel refusé |

Les alertes A1, A2, A3 sont levées par des actions réelles dans le labo ; A4 à A8 dépendent de
l'heure ou de volumes et sont démontrées en **rejouant des lignes de journal horodatées**.

---

## 5. Erreurs trouvées par les tests (et corrigées dans les livrables)
1. **Adressage WAN** : 172.0.0.40 et 193.0.0.90 étaient inclus dans les /25 des WAN du campus → passage en 193.0.0.0/26 et 172.0.0.0/27.
2. **rsyslog** : template utilisé avant d'être défini (action désactivée) ; et `%msg%` perdait le champ `date=` des journaux FortiGate → `%rawmsg-after-pri%`.
3. **PKI** : l'ordre du DN (`policy`) inversait CN et O → identités IPsec non reconnues ; CRL sans `authorityKeyIdentifier` → vérification de révocation impossible.

## 6. Ce qui n'a PAS pu être testé ici (à valider dans GNS3)
- La **syntaxe FortiOS** elle-même (aucun FortiGate-VM dans l'environnement) : les fichiers `.conf` ont été vérifiés en structure (blocs `config/end`, `edit/next` équilibrés), pas exécutés. Vérifier notamment sur votre version : `set timezone`, identifiants de catégories FortiGuard/applicatives (`set category ?`), `set proposal ?` (licence d'évaluation = chiffrement « low »).
- **HA FortiGate** (bascule, synchronisation des sessions et des SA IPsec).
- Portail captif FortiGate réel (page web), **IPS**, **filtre web par catégories FortiGuard** (nécessite une licence ; le filtre URL local et le filtrage DNS local fonctionnent sans).
- Tunnels **de secours** VPN_C2_B / VPN_CALCUL_B (seule la bascule du trafic Internet a été testée).
- `switchport protected` sur IOSvL2 (dans le labo, l'isolation est assurée par la règle 101).
- Scripts `sauvegarde_fortigate.sh`, `mode_examen.sh`, `exclure_etudiant.sh` contre l'API/SSH d'un vrai FortiGate (dans le labo, la déconnexion utilise l'API émulée du portail).
