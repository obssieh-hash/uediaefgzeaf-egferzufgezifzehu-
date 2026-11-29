#!/bin/bash
# =====================================================================
# Labo de validation Université Hodan (namespaces Linux)
# Chaque équipement GNS3 = un namespace réseau ; les FortiGate sont émulés
# par nftables (même base de règles, mêmes numéros), IPsec = strongSwan
# (IKEv2 réel, ESP en espace utilisateur), annuaire = OpenLDAP réel,
# MFA = FreeRADIUS + TOTP réel, SIEM = rsyslog + siem_alertes.py.
# Usage : sudo RUN=/chemin/de/travail ./lab_up.sh
# =====================================================================
set -e
LAB=$(cd "$(dirname "$0")" && pwd); CFG=$LAB/../configs; SRV=$CFG/serveurs
export RUN=${RUN:-/tmp/hodan-lab}; SOCK=/tmp/hl
"$LAB/lab_down.sh" >/dev/null 2>&1 || true
rm -rf "$RUN" "$SOCK"; mkdir -p "$RUN" "$SOCK"
export PKI=$RUN/pki
sysctl -qw net.netfilter.nf_log_all_netns=1
echo "== 1. PKI (configs/serveurs/pki/pki_hodan.sh)"
PKI_DIR=$PKI bash "$SRV/pki/pki_hodan.sh" init

# ---------------------------------------------------------------- réseau
nsadd() { ip netns add "$1"; ip -n "$1" link set lo up
          ip netns exec "$1" sysctl -qw net.ipv4.conf.all.rp_filter=0 net.ipv4.conf.default.rp_filter=0; }
router() { nsadd "$1"; ip netns exec "$1" sysctl -qw net.ipv4.ip_forward=1 net.ipv4.conf.all.ignore_routes_with_linkdown=1; }
link() { # nsA ifA ipA nsB ifB ipB
  ip link add "$2" netns "$1" type veth peer name "$5" netns "$4"
  [ -n "$3" ] && ip -n "$1" addr add "$3" dev "$2"; [ -n "$6" ] && ip -n "$4" addr add "$6" dev "$5"
  ip -n "$1" link set "$2" up; ip -n "$4" link set "$5" up; }
host() { # nom ip/prefix passerelle ns_fw if_fw   (un port de VLAN = un lien)
  nsadd "$1"; ip link add eth0 netns "$1" type veth peer name "$5" netns "$4"
  ip -n "$1" addr add "$2" dev eth0; ip -n "$1" link set eth0 up
  ip -n "$1" route add default via "$3" dev eth0 onlink
  ip -n "$4" addr add "$3/32" dev "$5" 2>/dev/null || true; ip -n "$4" link set "$5" up
  ip -n "$4" route add "${2%/*}/32" dev "$5"
  ip netns exec "$4" sysctl -qw "net.ipv4.conf.$5.proxy_arp=1" "net.ipv4.conf.$5.rp_filter=0"; }

echo "== 2. Topologie"
for r in fai1 fai2 fg fgc2 fgcalc; do router $r; done
nsadd ext
link fai1 f00 193.0.0.62/26 fg port1 193.0.0.1/26
link fai2 f00 172.0.0.30/27 fg port2 172.0.0.1/27
link fai1 f01 193.0.0.94/29 fgcalc port1 193.0.0.90/29
link fai1 f10 100.64.0.1/30 fai2 f10 100.64.0.2/30
link fai1 f11 8.8.8.1/24 ext eth0 8.8.8.8/24
ip -n ext addr add 8.8.8.9/24 dev eth0; ip -n ext route add default via 8.8.8.1
link fai2 f01 172.0.0.46/28 fgc2 port1 172.0.0.40/28
# FAI : routes + Null0 pour les réseaux privés (configs/FAI-*.txt)
ip -n fai1 route add 172.0.0.0/24 via 100.64.0.2; ip -n fai1 route add blackhole 10.0.0.0/8
ip -n fai2 route add 193.0.0.0/24 via 100.64.0.1; ip -n fai2 route add 8.8.8.0/24 via 100.64.0.1
ip -n fai2 route add blackhole 10.0.0.0/8
# VIP (arp-reply) sur port1
ip -n fg addr add 193.0.0.2/32 dev port1; ip -n fg addr add 193.0.0.3/32 dev port1
# Campus 1 : VLAN (1 lien par poste, proxy-ARP = isolation + passage par le FortiGate)
host scol   10.0.0.10/24 10.0.0.254 fg vlan10s
host exam   10.0.0.20/24 10.0.0.254 fg vlan10e
host ldap   20.0.0.5/24  20.0.0.254 fg vlan20l
host siem   20.0.0.7/24  20.0.0.254 fg vlan20s
host admit  20.0.0.10/24 20.0.0.254 fg vlan20a
host ens    30.0.0.10/24 30.0.0.254 fg vlan30
host adm    35.0.0.10/24 35.0.0.254 fg vlan35
host etu1   40.0.0.11/22 40.0.3.254 fg vlan40a
host etu2   40.0.0.12/22 40.0.3.254 fg vlan40b
host etu3   40.0.0.13/22 40.0.3.254 fg vlan40c
host salle  45.0.0.10/24 45.0.0.254 fg vlan45
host rech   48.0.0.10/24 48.0.0.254 fg vlan48
host moodle 60.0.0.10/24 60.0.0.254 fg port4m
host mail   60.0.0.11/24 60.0.0.254 fg port4l
for n in 10.0.0.0/24 20.0.0.0/24 30.0.0.0/24 35.0.0.0/24 40.0.0.0/22 45.0.0.0/24 48.0.0.0/24 60.0.0.0/24; do
  ip -n fg route add unreachable $n; done
# Double WAN : même rôle que distance/priority + link-monitor
ip -n fg route add default via 193.0.0.62 dev port1 metric 1
ip -n fg route add default via 172.0.0.30 dev port2 metric 20
ip -n fg route add blackhole 10.0.0.0/8 metric 254
# Campus 2
host pcc2    10.0.50.10/24 10.0.50.254 fgc2 vlan50
host c2salle 10.0.51.10/24 10.0.51.254 fgc2 vlan51
ip -n fgc2 route add default via 172.0.0.46
ip -n fgc2 route add blackhole 10.0.0.0/8 metric 254
# Centre de calcul
host node10 10.0.60.10/24 10.0.60.254 fgcalc port2a
host node11 10.0.60.11/24 10.0.60.254 fgcalc port2b
ip -n fgcalc route add default via 193.0.0.94

echo "== 3. Pare-feu (nftables = bases de règles FortiGate)"
ip netns exec fg nft -f "$LAB/fg_campus.nft"
ip netns exec fgc2 nft -f "$LAB/fgc2.nft"
ip netns exec fgcalc nft -f "$LAB/fgcalc.nft"
"$LAB/mode_examen_lab.sh" off >/dev/null

echo "== 4. SIEM (rsyslog + siem_alertes.py)"
mkdir -p "$RUN/siem/log" "$RUN/siem/work"
sed "s#/var/log/hodan#$RUN/siem/log#g" "$SRV/siem/10-hodan-siem.conf" > "$RUN/siem/rsyslog.conf"
sed -i "1i global(workDirectory=\"$RUN/siem/work\")" "$RUN/siem/rsyslog.conf"
rsyslogd -N1 -f "$RUN/siem/rsyslog.conf" >/dev/null 2>&1 && echo "   rsyslog : configuration valide"
ip netns exec siem rsyslogd -f "$RUN/siem/rsyslog.conf" -i "$RUN/siem/rsyslog.pid"
touch "$RUN/siem/log/fortigate.log"

echo "== 5. Annuaire OpenLDAP (LDIF livrés) + LDAPS"
L=$RUN/ldap; mkdir -p "$L/db" "$L/slapd.d"
cat > "$L/base.ldif" <<EOF
dn: cn=config
objectClass: olcGlobal
cn: config
olcPidFile: $L/slapd.pid
olcTLSCACertificateFile: $PKI/certs/ca-hodan.crt
olcTLSCertificateFile: $PKI/certs/SRV-LDAP.crt
olcTLSCertificateKeyFile: $PKI/private/SRV-LDAP.key

dn: cn=module{0},cn=config
objectClass: olcModuleList
cn: module{0}
olcModulePath: /usr/lib/ldap
olcModuleLoad: back_mdb

dn: cn=schema,cn=config
objectClass: olcSchemaConfig
cn: schema

include: file:///etc/ldap/schema/core.ldif
include: file:///etc/ldap/schema/cosine.ldif
include: file:///etc/ldap/schema/inetorgperson.ldif

dn: olcDatabase={0}config,cn=config
objectClass: olcDatabaseConfig
olcDatabase: {0}config
olcAccess: to * by dn.exact=gidNumber=0+uidNumber=0,cn=peercred,cn=external,cn=auth manage by * break

dn: olcDatabase={1}mdb,cn=config
objectClass: olcDatabaseConfig
objectClass: olcMdbConfig
olcDatabase: {1}mdb
olcDbDirectory: $L/db
olcSuffix: dc=hodan,dc=edu
olcRootDN: cn=admin,dc=hodan,dc=edu
olcRootPW: $(slappasswd -s 'ChangeMe-LdapAdmin!')
olcDbIndex: objectClass eq
olcDbIndex: uid eq
olcDbIndex: member eq
EOF
slapadd -n0 -F "$L/slapd.d" -l "$L/base.ldif" >/dev/null
LDAPI="ldapi://%2Ftmp%2Fhl%2Fldapi"
ip netns exec ldap slapd -F "$L/slapd.d" -h "ldap:/// ldaps:/// $LDAPI"
sleep 1
ldapmodify -Q -Y EXTERNAL -H "$LDAPI" -f "$SRV/ldap/01_memberof.ldif" >/dev/null
ldapadd    -Q -Y EXTERNAL -H "$LDAPI" -f "$SRV/ldap/02_schema_hodan.ldif" >/dev/null
ldapadd -x -H "$LDAPI" -D cn=admin,dc=hodan,dc=edu -w 'ChangeMe-LdapAdmin!' >/dev/null <<EOF
dn: dc=hodan,dc=edu
objectClass: dcObject
objectClass: organization
o: Universite Hodan
dc: hodan
EOF
ldapadd -x -H "$LDAPI" -D cn=admin,dc=hodan,dc=edu -w 'ChangeMe-LdapAdmin!' -f "$SRV/ldap/04_annuaire.ldif" >/dev/null
ldapmodify -Q -Y EXTERNAL -H "$LDAPI" -f "$SRV/ldap/03_acl.ldif" >/dev/null
echo "   annuaire chargé : $(ldapsearch -LLL -x -H $LDAPI -D cn=admin,dc=hodan,dc=edu -w 'ChangeMe-LdapAdmin!' -b dc=hodan,dc=edu '(objectClass=inetOrgPerson)' dn | grep -c ^dn) personnes"

echo "== 6. FreeRADIUS (LDAP + TOTP) — fichiers livrés"
R=$RUN/raddb; cp -a /etc/freeradius/3.0 "$R"
rm -f "$R/sites-enabled/"* "$R/mods-enabled/eap"
cp "$SRV/radius/mods-enabled_ldap_hodan"    "$R/mods-enabled/ldap_hodan"
cp "$SRV/radius/mods-enabled_linelog_hodan" "$R/mods-enabled/linelog_hodan"
cp "$SRV/radius/sites-enabled_hodan"        "$R/sites-enabled/hodan"
ln -sf ../mods-available/totp "$R/mods-enabled/totp"
cat "$SRV/radius/clients.conf" >> "$R/clients.conf"
cat "$SRV/radius/dictionary.hodan" >> "$R/dictionary"
sed -i 's/^\(\s*\)user = freerad/\1#user = freerad/; s/^\(\s*\)group = freerad/\1#group = freerad/' "$R/radiusd.conf"
# relais des journaux d'authentification de SRV-LDAP vers le SIEM (comme install_ldap.sh)
# (labo : linelog écrit dans un fichier relu par rsyslog imfile, faute de /dev/log par namespace)
sed -i "s#filename = syslog#filename = $RUN/radius-auth.log#" "$R/mods-enabled/linelog_hodan"
touch "$RUN/radius-auth.log"
cat > "$RUN/ldap-rsyslog.conf" <<EOF
global(workDirectory="$RUN/ldapwork")
module(load="imfile")
input(type="imfile" File="$RUN/radius-auth.log" Tag="radiusd:" Facility="local4")
*.* action(type="omfwd" target="20.0.0.7" port="514" protocol="udp")
EOF
mkdir -p "$RUN/ldapwork"
ip netns exec ldap rsyslogd -f "$RUN/ldap-rsyslog.conf" -i "$RUN/ldap-rsyslog.pid"
freeradius -XC -d "$R" >"$RUN/radius-check.log" 2>&1 && echo "   freeradius -XC : configuration valide" || { tail -20 "$RUN/radius-check.log"; exit 1; }
ip netns exec ldap freeradius -d "$R" -l "$RUN/radius.log"

echo "== 7. IPsec (strongSwan IKEv2 : PSK campus 2, certificats PKI centre de calcul)"
"$LAB/ipsec_lab.sh" up

echo "== 8. Services métier, DNS, portail captif, journalisation"
SVCPY=$LAB/svc.py
bg() { ip netns exec "$1" env PKI="$PKI" RUN="$RUN" "${@:2}" >>"$RUN/$1.log" 2>&1 & }
bg scol   python3 $SVCPY SRV-SCOL 8443:tls:SRV-SCOL 22:raw
bg exam   python3 $SVCPY SRV-EXAM 443:tls:SRV-EXAM 80:http
bg moodle python3 $SVCPY SRV-MOODLE 443:tls:SRV-MOODLE 8443:http 22:raw
bg mail   python3 $SVCPY SRV-MAIL 443:tls:SRV-MAIL 993:tls:SRV-MAIL 8443:http
bg ext    env BIND=8.8.8.8 python3 $SVCPY INTERNET 80:http 443:tls:SRV-MOODLE 22:raw 8080:http
bg node10 python3 $SVCPY NOEUD-CALCUL 22:raw
bg node11 python3 $SVCPY NOEUD-2 22:raw
bg ens    python3 $SVCPY PC-ENS 22:raw
bg etu2   python3 $SVCPY PC-ETU2 22:raw 445:raw
bg pcc2   python3 $SVCPY PC-C2 22:raw
# DNS "Internet" (PC-EXT) et DNS filtrant du FortiGate (profil DNS_ETU)
ip netns exec ext dnsmasq --no-resolv --no-hosts -C /dev/null --pid-file="$RUN/dns-ext.pid" \
   --address=/casino.test/8.8.8.8 --address=/torrent.test/8.8.8.8 --address=/wiki.test/8.8.8.8 --address=/moodle.hodan.edu/193.0.0.2
ip netns exec fg dnsmasq --no-resolv --no-hosts -C /dev/null --pid-file="$RUN/dns-fg.pid" --server=8.8.8.8 \
   --listen-address=40.0.3.254 --listen-address=45.0.0.254 --bind-dynamic --log-queries --log-facility="$RUN/dns.log" \
   --address=/casino.test/40.0.3.254 --address=/torrent.test/40.0.3.254 --address=/proxy-anonyme.test/40.0.3.254 \
   --address=/triche-examen.test/40.0.3.254
bg fg python3 "$LAB/portail.py"
bg fg python3 $SVCPY FG-CAMPUS-ADMIN 4443:tls:FG-CAMPUS-ADMIN   # GUI admin (HTTPS, certificat PKI)
bg fg python3 "$LAB/fgt_logger.py"
# Moteur d'alertes SIEM
ldapsearch -LLL -x -H "$LDAPI" -D cn=admin,dc=hodan,dc=edu -w 'ChangeMe-LdapAdmin!' -b ou=personnes,dc=hodan,dc=edu \
  '(memberOf=cn=GRP_ENS,ou=groupes,dc=hodan,dc=edu)' uid | awk '/^uid:/{print $2}' > "$RUN/siem/enseignants.txt"
echo "# date;debut;fin" > "$RUN/siem/examens.csv"
cat > "$RUN/siem/siem.json" <<EOF
{"enseignants_fichier": "$RUN/siem/enseignants.txt", "examens_fichier": "$RUN/siem/examens.csv",
 "sortie_alertes": "$RUN/siem/log/alertes.log", "seuil_octets": 5000000}
EOF
sleep 2
echo "== Labo prêt. Lancer : sudo RUN=$RUN $LAB/tests.sh"
