#!/usr/bin/env python3
"""Génère commandes/NN_<équipement>.txt : configuration + vérification, un fichier par équipement."""
import os, json
B = os.path.dirname(os.path.abspath(__file__)) + "/.."
C, S = f"{B}/configs", f"{B}/configs/serveurs"
def rd(p): return open(p, encoding="utf-8").read().rstrip() + "\n"

VERIF_FAI1 = """show ip interface brief
show ip route
show running-config
ping 193.0.0.1
ping 193.0.0.90
ping 100.64.0.2
ping 172.0.0.40
ping 8.8.8.8
traceroute 172.0.0.40
show interfaces FastEthernet0/0 | include line protocol|packets"""
VERIF_FAI2 = """show ip interface brief
show ip route
show running-config
ping 172.0.0.1
ping 172.0.0.40
ping 100.64.0.1
ping 193.0.0.1
traceroute 8.8.8.8"""
VERIF_FGA = """# --- Système / interfaces / routage ---
get system status
get system interface physical
show system interface
get router info routing-table all
diagnose sys link-monitor status
get system performance status

# --- Haute disponibilité ---
get system ha status
diagnose sys ha checksum cluster
diagnose sys ha history read
execute ha manage 1 admin
execute ha failover set 1
execute ha failover unset 1

# --- VPN IPsec ---
get vpn ipsec tunnel summary
diagnose vpn ike gateway list
diagnose vpn tunnel list name VPN_CALCUL
diagnose vpn tunnel up VPN_CALCUL_P2 VPN_CALCUL
diagnose vpn ike log-filter dst-addr4 193.0.0.90
diagnose debug application ike -1
diagnose debug enable
diagnose debug disable

# --- Annuaire / portail captif / MFA ---
diagnose test authserver ldap SRV-LDAP etu1 Etu1-Hodan!
diagnose test authserver radius SRV-RADIUS-MFA pap prof1 Prof1-Hodan!123456
diagnose firewall auth list
diagnose firewall auth filter user etu1
diagnose firewall auth clear
diagnose firewall auth filter clear

# --- Règles / mode examen / shaping ---
show firewall policy
show firewall policy 402
show firewall schedule recurring SCH_EXAMEN
diagnose firewall iprope list 100004
diagnose firewall shaper traffic-shaper list
diagnose firewall shaper traffic-shaper stats

# --- Journaux (SIEM 20.0.0.7) ---
show log syslogd setting
diagnose log test
execute log filter category 0
execute log filter field policyid 402
execute log display
execute log filter reset

# --- Dépannage d'un flux (ex. PC-ETU1 -> SRV-SCOL) ---
diagnose sniffer packet any 'host 10.0.0.10 and port 8443' 4 10
diagnose debug flow filter addr 40.0.0.11
diagnose debug flow show function-name enable
diagnose debug flow trace start 20
diagnose debug enable
diagnose debug disable
diagnose debug reset

# --- Sauvegarde manuelle ---
execute backup config tftp FG-CAMPUS.conf 20.0.0.7"""
VERIF_FGB = """get system ha status
diagnose sys ha checksum show
diagnose sys ha checksum cluster
execute ha manage 0 admin
get system interface physical"""
VERIF_C2 = """get system interface physical
get router info routing-table all
diagnose firewall proute list
get vpn ipsec tunnel summary
diagnose vpn ike gateway list
execute ping-options source 10.0.51.254
execute ping 10.0.0.20
execute ping-options source 10.0.50.254
execute ping 60.0.0.10
execute log filter category 0
execute log display"""
VERIF_CALC = """get system interface physical
get router info routing-table all
get vpn ipsec tunnel summary
diagnose vpn tunnel list name VPN_HODAN_0
get vpn certificate local
get vpn certificate ca
diagnose sniffer packet any 'port 22' 4 10
execute log filter category 0
execute log display"""
VERIF_SWC = """show vlan brief
show interfaces trunk
show interfaces status
show interfaces GigabitEthernet2/3 switchport
show spanning-tree summary
show running-config"""
VPCS = """# Commandes à taper dans la console de chaque VPCS (puis "save")
# ---------------------------------------------------------------
PC-ADM-IT   : ip 20.0.0.10/24 20.0.0.254
              ip dns 8.8.8.8
PC-ENS      : ip 30.0.0.10/24 30.0.0.254        (ou : ip dhcp)
PC-ADM      : ip 35.0.0.10/24 35.0.0.254        (ou : ip dhcp)
PC-ETU1     : ip dhcp                           (labo : ip 40.0.0.11/22 40.0.3.254)
PC-ETU2     : ip dhcp                           (labo : ip 40.0.0.12/22 40.0.3.254)
PC-ETU3     : ip dhcp                           (labo : ip 40.0.0.13/22 40.0.3.254)
PC-SALLE    : ip 45.0.0.10/24 45.0.0.254
PC-RECH     : ip 48.0.0.10/24 48.0.0.254
PC-C2       : ip 10.0.50.10/24 10.0.50.254
PC-C2-SALLE : ip 10.0.51.10/24 10.0.51.254
NOEUD-CALCUL: ip 10.0.60.10/24 10.0.60.254
NOEUD-2     : ip 10.0.60.11/24 10.0.60.254
PC-EXT      : ip 8.8.8.8/24 8.8.8.1
Puis sur chaque VPCS : save

# Vérification depuis un VPCS
show ip
ping <passerelle>
trace 8.8.8.8

# Tests depuis les postes Linux (VM) — résultat attendu
PC-ETU1  : curl -k https://60.0.0.10/            -> refusé avant portail, OK après
PC-ETU1  : nc -zv 10.0.0.10 8443                 -> refusé (règle 102)
PC-ETU1  : nc -zv 40.0.0.12 22                   -> refusé (isolation, règle 101)
PC-ETU1  : dig casino.test                       -> 40.0.3.254 (blocage DNS)
PC-ENS   : https://30.0.0.254:1000 (mot de passe + code TOTP) puis curl -k https://10.0.0.10:8443/ -> OK
PC-SALLE : curl http://8.8.8.8/                  -> OK hors examen, refusé en examen (402)
PC-SALLE : curl -k https://10.0.0.20/            -> OK dans les deux modes
PC-RECH  : ssh user@10.0.60.10                   -> OK (VPN_CALCUL)
PC-RECH  : nc -zv 10.0.60.11 22                  -> refusé
PC-EXT   : curl -k https://193.0.0.2/            -> Moodle OK
PC-EXT   : nc -zv 193.0.0.2 8443                 -> refusé et journalisé (801)"""

devices = [
 ("01_FAI-1_Cisco3745", "FAI-1 — Routeur Cisco 3745", rd(f"{C}/FAI-1.txt"), VERIF_FAI1),
 ("02_FAI-2_Cisco3745", "FAI-2 — Routeur Cisco 3745", rd(f"{C}/FAI-2.txt"), VERIF_FAI2),
 ("03_FG-CAMPUS-A_F200", "FG-CAMPUS-A — FortiGate F200 (HA primaire)", rd(f"{C}/FG-CAMPUS-A.conf"), VERIF_FGA),
 ("04_FG-CAMPUS-B_F200", "FG-CAMPUS-B — FortiGate F200 (HA secondaire)", rd(f"{C}/FG-CAMPUS-B.conf"), VERIF_FGB),
 ("05_FG-CAMPUS2_F200", "FG-CAMPUS2 — FortiGate F200 (second campus)", rd(f"{C}/FG-CAMPUS2.conf"), VERIF_C2),
 ("06_FG-CALCUL_F200", "FG-CALCUL — FortiGate F200 (centre de calcul)", rd(f"{C}/FG-CALCUL.conf"), VERIF_CALC),
 ("07_SW-COEUR_IOSvL2", "SW-CŒUR — Commutateur cœur (IOSvL2)", rd(f"{C}/SW-COEUR_IOSvL2.txt"), VERIF_SWC),
 ("08_SWITCHS_GNS3", "SW-SALLES, SW-C2, SW-DMZ, SW-WAN1/2, SW-CALC — switchs intégrés GNS3",
    rd(f"{C}/SWITCHS_GNS3_autres.txt") + "\n" + rd(f"{C}/SW-COEUR_switch-GNS3.txt"),
    "Pas de CLI : vérifier par des ping de bout en bout (VPCS) et\nclic droit sur le lien > Start capture (Wireshark)."),
 ("09_POSTES_VPCS", "Postes VPCS / VM", VPCS, ""),
 ("10_SRV-CA_PKI", "SRV-CA (20.0.0.6) — PKI interne", rd(f"{S}/pki/pki_hodan.sh"),
  """./pki_hodan.sh init
openssl verify -CAfile pki/certs/ca-hodan.crt pki/certs/FG-CAMPUS-VPN.crt
openssl x509 -in pki/certs/FG-CALCUL-VPN.crt -noout -subject -dates
./pki_hodan.sh revoke FG-CAMPUS-VPN
openssl crl -in pki/crl/hodan.crl -noout -text"""),
 ("11_SRV-LDAP_OpenLDAP", "SRV-LDAP (20.0.0.5) — Annuaire OpenLDAP",
  "\n".join(f"########## {f}\n" + rd(f"{S}/ldap/{f}") for f in
            ["install_ldap.sh", "01_memberof.ldif", "02_schema_hodan.ldif", "03_acl.ldif", "04_annuaire.ldif", "README_comptes.txt"]),
  """systemctl status slapd
ldapsearch -x -H ldaps://20.0.0.5 -D cn=fortigate,ou=services,dc=hodan,dc=edu -W -b dc=hodan,dc=edu uid=prof1 memberOf
ldapsearch -LLL -Y EXTERNAL -H ldapi:/// -b cn=config olcOverlay
ldapwhoami -x -H ldaps://20.0.0.5 -D uid=etu1,ou=personnes,dc=hodan,dc=edu -W"""),
 ("12_SRV-LDAP_FreeRADIUS", "SRV-LDAP — FreeRADIUS (MFA enseignants)",
  "\n".join(f"########## {f}\n" + rd(f"{S}/radius/{f}") for f in
            ["install_radius.sh", "mods-enabled_ldap_hodan", "mods-enabled_linelog_hodan", "sites-enabled_hodan", "clients.conf", "dictionary.hodan"]),
  """freeradius -XC
systemctl status freeradius
radtest prof1 'Prof1-Hodan!123456' 127.0.0.1 0 testing123
freeradius -X        # mode débogage (arrêter le service avant)"""),
 ("13_SRV-SIEM", "SRV-SIEM (20.0.0.7) — rsyslog + alertes",
  "\n".join(f"########## {f}\n" + rd(f"{S}/siem/{f}") for f in
            ["install_siem.sh", "10-hodan-siem.conf", "siem-alertes.service", "siem_alertes.py"]),
  """rsyslogd -N1
systemctl status rsyslog siem-alertes
tail -f /var/log/hodan/fortigate.log
tail -f /var/log/hodan/alertes.log
python3 /opt/hodan/siem_alertes.py /var/log/hodan/fortigate.log"""),
 ("14_SERVEURS_METIER", "SRV-MOODLE, SRV-MAIL, SRV-SCOL, SRV-EXAM, PC-EXT — services",
  rd(f"{S}/services/services_metier.sh"),
  """ss -ltnp
curl -k https://127.0.0.1/
curl -k https://127.0.0.1:8443/"""),
 ("15_SCRIPTS_EXPLOITATION", "Scripts d'exploitation (exclusion, sauvegarde, mode examen)",
  "\n".join(f"########## {f}\n" + rd(f"{S}/scripts/{f}") for f in
            ["exclure_etudiant.sh", "sauvegarde_fortigate.sh", "mode_examen.sh"]),
  """./exclure_etudiant.sh etu1
./mode_examen.sh statut
./mode_examen.sh planifier 14:00 16:00
./mode_examen.sh normal
ls -l /srv/sauvegardes/fortigate/"""),
]
out = f"{B}/commandes"; os.makedirs(out, exist_ok=True)
for fid, titre, cfg, verif in devices:
    with open(f"{out}/{fid}.txt", "w", encoding="utf-8") as f:
        f.write(f"{'='*70}\n{titre}\n{'='*70}\n\n### 1. CONFIGURATION\n\n{cfg}\n")
        if verif: f.write(f"\n### 2. COMMANDES DE VÉRIFICATION\n\n{verif}\n")
json.dump([{"id": d[0], "titre": d[1], "config": d[2], "verif": d[3]} for d in devices],
          open(f"{B}/rapport/commandes.json", "w", encoding="utf-8"), ensure_ascii=False)
print(len(devices), "fichiers")
