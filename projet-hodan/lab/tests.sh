#!/bin/bash
# =====================================================================
# Cahier de tests automatisé — Université Hodan (labo namespaces)
# Usage : sudo RUN=<dossier du labo> ./tests.sh      (après lab_up.sh)
# Chaque test : nœud source + commande + résultat attendu + verdict,
# et pour les refus : la ligne de journal FortiGate reçue par le SIEM.
# =====================================================================
LAB=$(cd "$(dirname "$0")" && pwd); SRV=$LAB/../configs/serveurs
RUN=${RUN:?}; PKI=$RUN/pki; CA=$PKI/certs/ca-hodan.crt
FGLOG=$RUN/siem/log/fortigate.log; OUT=$RUN/resultats_tests.txt
PASS=0; FAIL=0; : > "$OUT"
export LDAPTLS_CACERT=$CA
unset http_proxy https_proxy HTTP_PROXY HTTPS_PROXY ALL_PROXY all_proxy no_proxy NO_PROXY   # le labo est interne
X() { ip netns exec "$@"; }
log() { echo "$*" | tee -a "$OUT"; }
res() { # id description attendu(OK/KO) code_retour [preuve]
  local got; [ "$4" = 0 ] && got=OK || got=KO
  if [ "$got" = "$3" ]; then PASS=$((PASS+1)); v="PASS"; else FAIL=$((FAIL+1)); v="FAIL"; fi
  printf "%-4s %-4s attendu=%-2s obtenu=%-2s  %s\n" "$1" "$v" "$3" "$got" "$2" | tee -a "$OUT"
  [ -n "$5" ] && echo "            ↳ $5" | tee -a "$OUT"; return 0; }
tcp()   { X "$1" nc -z -w 3 "$2" "$3" >/dev/null 2>&1; }                 # ns ip port
https() { X "$1" curl -sf --max-time 4 --cacert "$CA" --resolve "$2:$3:$4" "https://$2:$3/" >/dev/null; } # ns nom port ip
http()  { X "$1" curl -sf --max-time 4 "http://$2/" ; }
login() { X "$1" curl -s --max-time 8 -d "user=$3&password=$4" "http://$2:1000/login"; }
totp()  { python3 - "$1" <<'P'
import base64,hmac,hashlib,struct,time,sys
k=base64.b32decode(sys.argv[1]); c=int(time.time())//30
h=hmac.new(k,struct.pack(">Q",c),hashlib.sha1).digest(); o=h[-1]&15
print("%06d"%((struct.unpack(">I",h[o:o+4])[0]&0x7fffffff)%1000000))
P
}
SECRET=$(awk '/^uid: prof1/{f=1} f&&/hodanTotpSecret/{print $2; exit}' "$SRV/ldap/04_annuaire.ldif")
preuve() { sleep 1.5; grep -E "$1" "$FGLOG" | tail -1 | cut -c1-230; }
section() { log ""; log "=== $* ==="; }

"$LAB/mode_examen_lab.sh" off >/dev/null
log "Cahier de tests — $(date '+%F %T')"

section "A. ISOLATION ET PORTAIL CAPTIF (VLAN 40)"
tcp etu1 8.8.8.8 80;  res T01 "PC-ETU1 non authentifié -> Internet :80" KO $? "$(preuve 'srcip=40.0.0.11 .*dstip=8.8.8.8 .*policyid=0 ')"
tcp etu1 60.0.0.10 443; res T02 "PC-ETU1 non authentifié -> SRV-MOODLE :443" KO $?
X etu1 curl -sf --max-time 3 http://40.0.3.254:1000/ >/dev/null; res T03 "PC-ETU1 non authentifié -> portail captif 40.0.3.254:1000" OK $?
r=$(login etu1 40.0.3.254 etu1 'Etu1-Hodan!'); [[ $r == "AUTH OK"* ]]; res T04 "Portail : etu1 / mot de passe annuaire (LDAPS, GRP_ETU)" OK $? "$r"
r=$(login etu2 40.0.3.254 etu2 'mauvais'); [[ $r == "AUTH OK"* ]]; res T05 "Portail : etu2 avec mauvais mot de passe" KO $? "$r"
http etu1 8.8.8.8 >/dev/null; res T06 "PC-ETU1 authentifié -> Internet HTTP" OK $? "$(preuve 'srcip=40.0.0.11 .*policyid=104 ')"
https etu1 moodle.hodan.edu 443 60.0.0.10; res T07 "PC-ETU1 authentifié -> Moodle HTTPS (certificat PKI vérifié)" OK $? "$(preuve 'policyid=103 ')"
tcp etu1 8.8.8.8 22; res T08 "PC-ETU1 authentifié -> Internet SSH (hors HTTP/HTTPS/DNS)" KO $?
tcp etu1 40.0.0.12 22; res T09 "PC-ETU1 -> PC-ETU2 (isolation client)" KO $? "$(preuve 'policyid=101 ')"
tcp etu1 30.0.0.10 22; res T10 "PC-ETU1 -> PC-ENS" KO $?
tcp etu1 10.0.0.10 8443; res T11 "PC-ETU1 -> SRV-SCOL :8443" KO $? "$(preuve 'srcip=40.0.0.11 .*policyid=102 ')"
tcp etu1 10.0.0.20 443; res T12 "PC-ETU1 -> SRV-EXAM :443" KO $?
tcp etu2 8.8.8.8 80; res T13 "PC-ETU2 (non authentifié) -> Internet" KO $?

section "B. FILTRAGE DNS ÉTUDIANTS (profil DNS_ETU)"
a=$(X etu1 dig +short +time=2 casino.test @8.8.8.8); [ "$a" = "40.0.3.254" ]; res T14 "PC-ETU1 résout casino.test -> page de blocage 40.0.3.254" OK $? "$(sleep 1; preuve 'subtype="dns".*casino.test')"
a=$(X etu1 dig +short +time=2 wiki.test @8.8.8.8); [ "$a" = "8.8.8.8" ]; res T15 "PC-ETU1 résout wiki.test (autorisé)" OK $? "réponse=$a"

section "C. ENSEIGNANTS — SCOLARITÉ AVEC MFA (RADIUS LDAP+TOTP)"
tcp ens 10.0.0.10 8443; res T16 "PC-ENS sans identité -> SRV-SCOL :8443" KO $? "$(preuve 'srcip=30.0.0.10 .*policyid=0 ')"
r=$(login ens 30.0.0.254 prof1 'Prof1-Hodan!'); [[ $r == "AUTH OK"* ]]; res T17 "prof1 mot de passe SEUL (sans code TOTP)" KO $? "$r"
r=$(login ens 30.0.0.254 prof1 'Prof1-Hodan!000000'); [[ $r == "AUTH OK"* ]]; res T18 "prof1 mot de passe + MAUVAIS code TOTP" KO $? "$r"
r=$(login ens 30.0.0.254 prof1 "Prof1-Hodan!$(totp $SECRET)"); [[ $r == "AUTH OK"* ]]; res T19 "prof1 mot de passe + bon code TOTP" OK $? "$r"
https ens scol.hodan.edu 8443 10.0.0.10; res T20 "PC-ENS authentifié (MFA) -> SRV-SCOL :8443" OK $? "$(preuve 'policyid=201 .*user="prof1"')"
https ens moodle.hodan.edu 443 60.0.0.10 && tcp ens 60.0.0.11 993; res T21 "PC-ENS -> Moodle 443 + Mail IMAPS 993" OK $?
tcp ens 10.0.0.20 443; res T22 "PC-ENS -> SRV-EXAM" KO $?

section "D. ADMINISTRATIF"
tcp adm 10.0.0.10 8443; res T23 "PC-ADM sans identité -> SRV-SCOL" KO $?
r=$(login adm 35.0.0.254 adm1 'Adm1-Hodan!'); https adm scol.hodan.edu 8443 10.0.0.10; res T24 "PC-ADM authentifié (adm1, GRP_ADM) -> SRV-SCOL :8443" OK $? "$r / $(preuve 'policyid=301 ')"
r=$(login adm 35.0.0.254 etu3 'Etu3-Hodan!'); [[ $r == "AUTH OK"* ]]; res T25 "Compte étudiant sur le portail administratif" KO $? "$r"

section "E. MODE EXAMEN (SCH_EXAMEN) — CAMPUS 1 ET CAMPUS 2"
log "    -> $("$LAB/mode_examen_lab.sh" off)"
http salle 8.8.8.8 >/dev/null; res T26 "[normal] PC-SALLE -> Internet" OK $?
https salle moodle.hodan.edu 443 60.0.0.10; res T27 "[normal] PC-SALLE -> Moodle" OK $?
https salle exam.hodan.edu 443 10.0.0.20; res T28 "[normal] PC-SALLE -> SRV-EXAM" OK $?
http c2salle 8.8.8.8 >/dev/null; res T29 "[normal] PC-C2-SALLE -> Internet (via tunnel + campus 1)" OK $?
log "    -> $("$LAB/mode_examen_lab.sh" on)"
https salle exam.hodan.edu 443 10.0.0.20; res T30 "[EXAMEN] PC-SALLE -> SRV-EXAM" OK $? "$(preuve 'srcip=45.0.0.10 .*policyid=401 ')"
http salle 8.8.8.8 >/dev/null; res T31 "[EXAMEN] PC-SALLE -> Internet (contournement)" KO $? "$(preuve 'srcip=45.0.0.10 .*policyid=402 ')"
tcp salle 60.0.0.10 443; res T32 "[EXAMEN] PC-SALLE -> Moodle" KO $?
https c2salle exam.hodan.edu 443 10.0.0.20; res T33 "[EXAMEN] PC-C2-SALLE -> SRV-EXAM (piloté par le siège)" OK $?
http c2salle 8.8.8.8 >/dev/null; res T34 "[EXAMEN] PC-C2-SALLE -> Internet" KO $? "$(preuve 'srcip=10.0.51.10 .*policyid=402 ')"
log "    -> $("$LAB/mode_examen_lab.sh" off)"
http salle 8.8.8.8 >/dev/null && http c2salle 8.8.8.8 >/dev/null; res T35 "[désactivé] PC-SALLE et PC-C2-SALLE -> Internet de nouveau" OK $?

section "F. PUBLICATION (VIP) — SCOLARITÉ JAMAIS PUBLIÉE"
https ext moodle.hodan.edu 443 193.0.0.2; res T36 "PC-EXT -> VIP Moodle 193.0.0.2:443" OK $? "$(preuve 'srcip=8.8.8.8 .*policyid=803 ')"
https ext mail.hodan.edu 443 193.0.0.3 && tcp ext 193.0.0.3 993; res T37 "PC-EXT -> VIP Mail 193.0.0.3 :443 et :993" OK $?
tcp ext 193.0.0.2 8443; res T38 "PC-EXT -> 193.0.0.2:8443" KO $? "$(preuve 'srcip=8.8.8.8 .*policyid=801 ')"
tcp ext 193.0.0.3 8443; res T39 "PC-EXT -> 193.0.0.3:8443" KO $?
tcp ext 193.0.0.1 8443; res T40 "PC-EXT -> 193.0.0.1:8443 (FortiGate)" KO $? "$(preuve 'srcip=8.8.8.8 .*dstport=8443 .*local-in')"
tcp ext 172.0.0.1 8443; res T41 "PC-EXT -> 172.0.0.1:8443 (WAN2)" KO $?
tcp ext 193.0.0.2 22; res T42 "PC-EXT -> 193.0.0.2:22 (refus implicite)" KO $? "$(preuve 'srcip=8.8.8.8 .*dstport=22 .*policyid=0 ')"
tcp ext 10.0.0.10 8443; res T43 "PC-EXT -> 10.0.0.10:8443 (adresse privée)" KO $?
tcp ext 193.0.0.1 4443; res T44 "PC-EXT -> administration FortiGate 193.0.0.1:4443" KO $?

section "G. VPN RECHERCHE (IPsec certificats, /32 <-> /32, TCP 22)"
r=$(X rech timeout 4 nc -w 3 10.0.60.10 22 </dev/null); [[ $r == SSH-2.0-NOEUD-CALCUL* ]]; res T45 "PC-RECH -> 10.0.60.10:22 via VPN_CALCUL" OK $? "bannière=$r / $(preuve 'policyid=501 ')"
tcp ens 10.0.60.10 22; res T46 "PC-ENS -> 10.0.60.10:22" KO $?
tcp rech 10.0.60.11 22; res T47 "PC-RECH -> 10.0.60.11:22" KO $?
b=$("$LAB/ipsec_lab.sh" sas fgcalc 2>/dev/null | grep -A3 'RECH:' | grep -oE 'in +[0-9a-f]+, +[0-9]+ bytes' | head -1); [[ "$b" =~ ,\ +[1-9][0-9]*\ bytes ]]; res T48 "Compteurs ESP du tunnel RECH (FG-CALCUL)" OK $? "$b"

section "H. CAMPUS 2 (VPN_C2)"
https pcc2 moodle.hodan.edu 443 60.0.0.10; res T49 "PC-C2 -> Moodle via tunnel" OK $? "$(preuve 'srcip=10.0.50.10 .*policyid=601 ')"
tcp pcc2 10.0.0.10 8443; res T50 "PC-C2 sans identité -> SRV-SCOL" KO $?
http pcc2 8.8.8.8 >/dev/null; res T51 "PC-C2 -> Internet (sortie locale campus 2)" OK $?

section "I. ADMINISTRATION DURCIE"
tcp admit 20.0.0.254 4443; res T52 "PC-ADM-IT -> FortiGate :4443" OK $?
tcp etu1 40.0.3.254 4443; res T53 "PC-ETU1 -> FortiGate :4443" KO $? "$(preuve 'srcip=40.0.0.11 .*dstport=4443 ')"
tcp admit 10.0.0.10 22; res T54 "PC-ADM-IT -> SRV-SCOL SSH (administration)" OK $?

section "J. ANNUAIRE"
X fg ldapsearch -LLL -H ldaps://20.0.0.5 -D cn=fortigate,ou=services,dc=hodan,dc=edu -w 'ChangeMe-LdapBind!' -b dc=hodan,dc=edu uid=prof1 memberOf | grep -q GRP_ENS
res T55 "FortiGate -> LDAPS 636 (certificat PKI), memberOf=GRP_ENS" OK $?
X ldap ldapsearch -LLL -H ldaps://20.0.0.5 -D uid=etu1,ou=personnes,dc=hodan,dc=edu -w 'Etu1-Hodan!' -b uid=prof1,ou=personnes,dc=hodan,dc=edu hodanTotpSecret 2>/dev/null | grep -q hodanTotpSecret
res T56 "Étudiant lit le secret TOTP d'un enseignant (ACL)" KO $?

section "K. DOUBLE WAN — BASCULE"
ip -n fai1 link set f00 down; sleep 1
r=$(http etu1 8.8.8.8); [[ $r == *"client 172.0.0.1"* ]]; res T57 "Lien FAI-1 coupé : PC-ETU1 -> Internet sort par WAN2 (NAT 172.0.0.1)" OK $? "$r"
ip -n fai1 link set f00 up; sleep 1
r=$(http etu1 8.8.8.8); [[ $r == *"client 193.0.0.1"* ]]; res T58 "Lien FAI-1 rétabli : retour sur WAN1 (NAT 193.0.0.1)" OK $? "$r"

section "L. EXCLUSION D'UN ÉTUDIANT EN < 5 MIN"
r=$(login etu3 40.0.3.254 etu3 'Etu3-Hodan!'); http etu3 8.8.8.8 >/dev/null; res T59 "etu3 authentifié -> Internet" OK $? "$r"
T0=$(date +%s.%N)
X ldap ldapmodify -x -H ldap://127.0.0.1 -D cn=admin,dc=hodan,dc=edu -w 'ChangeMe-LdapAdmin!' >/dev/null <<L
dn: cn=GRP_ETU,ou=groupes,dc=hodan,dc=edu
changetype: modify
delete: member
member: uid=etu3,ou=personnes,dc=hodan,dc=edu

dn: cn=GRP_EXCLUS,ou=groupes,dc=hodan,dc=edu
changetype: modify
add: member
member: uid=etu3,ou=personnes,dc=hodan,dc=edu
L
X ldap curl -s -d user=etu3 http://20.0.0.254:1000/deauth >/dev/null
D=$(python3 -c "import time;print(round(time.time()-$T0,2))")
http etu3 8.8.8.8 >/dev/null; res T60 "etu3 exclu (annuaire + déconnexion) -> Internet" KO $? "coupé en $D s (< 300 s) / $(preuve 'Authentication logout.*etu3')"
r=$(login etu3 40.0.3.254 etu3 'Etu3-Hodan!'); [[ $r == "AUTH OK"* ]]; res T61 "etu3 exclu tente de se ré-authentifier" KO $? "$r"

section "M. PRIORITÉ EXAMEN (shaping)"
X exam pkill -f "svc.py SRV-EXAM" ; X exam iperf3 -s -B 10.0.0.20 -p 443 -D; X ext iperf3 -s -B 8.8.8.9 -p 443 -D; sleep 1
"$LAB/mode_examen_lab.sh" on >/dev/null
E=$(X etu1 iperf3 -c 8.8.8.9 -p 443 -R -t 3 -J | python3 -c "import json,sys;print(round(json.load(sys.stdin)['end']['sum_received']['bits_per_second']/1e6,1))")
S=$(X salle iperf3 -c 10.0.0.20 -p 443 -R -t 3 -J | python3 -c "import json,sys;print(round(json.load(sys.stdin)['end']['sum_received']['bits_per_second']/1e6,1))")
python3 -c "exit(0 if $E<=22 and $S>100 else 1)"; res T62 "[EXAMEN] étudiants bridés, examen prioritaire" OK $? "étudiant=$E Mbit/s ; salle->SRV-EXAM=$S Mbit/s"
"$LAB/mode_examen_lab.sh" off >/dev/null
E2=$(X etu1 iperf3 -c 8.8.8.9 -p 443 -R -t 3 -J | python3 -c "import json,sys;print(round(json.load(sys.stdin)['end']['sum_received']['bits_per_second']/1e6,1))")
python3 -c "exit(0 if $E2>100 else 1)"; res T63 "[normal] étudiants non bridés" OK $? "étudiant=$E2 Mbit/s"
pkill -f "iperf3 -s"; X exam env PKI="$PKI" python3 "$LAB/svc.py" SRV-EXAM 443:tls:SRV-EXAM 80:http >/dev/null 2>&1 &

section "N. SCÉNARIO D'INCIDENT (hameçonnage enseignant)"
log "  Étape 1-2 : l'étudiant (PC-ETU2, Wi-Fi étudiant) a le mot de passe de prof1"
r=$(login etu2 40.0.3.254 prof1 'Prof1-Hodan!'); [[ $r == "AUTH OK"* ]]; res T64 "Portail étudiant avec le compte prof1" KO $? "$r / $(preuve 'Authentication failed.*srcip=40.0.0.12 .*prof1')"
login etu2 40.0.3.254 etu2 'Etu2-Hodan!' >/dev/null
tcp etu2 10.0.0.10 8443; res T65 "PC-ETU2 -> SRV-SCOL :8443 (même authentifié)" KO $? "$(preuve 'srcip=40.0.0.12 .*policyid=102 ')"
"$LAB/mode_examen_lab.sh" on >/dev/null
log "  Étape 3 : depuis une salle en mode examen, contournement vers Internet et Moodle"
tcp salle 8.8.8.8 443; res T66 "PC-SALLE [EXAMEN] -> Internet 443" KO $? "$(preuve 'srcip=45.0.0.10 .*dstport=443 .*policyid=402 ')"
tcp salle 60.0.0.10 443; res T67 "PC-SALLE [EXAMEN] -> Moodle" KO $?
"$LAB/mode_examen_lab.sh" off >/dev/null

section "O. SIEM — ALERTES"
P=(); for p in $(seq 1 60); do X etu1 nc -z -w 1 10.0.0.10 $((1000+p)) >/dev/null 2>&1 & P+=($!); done; wait "${P[@]}"
r=$(login pcc2 20.0.0.254 prof1 "Prof1-Hodan!$(totp $SECRET)")
https pcc2 scol.hodan.edu 8443 10.0.0.10; res T68 "prof1 (MFA) depuis le campus 2 -> SRV-SCOL" OK $? "$r"
# Rejeu de journaux FortiGate horodatés (alertes dépendant de l'heure / de volumes)
J=$(date +%F); Y=$(date -d yesterday +%F)
send() { X fg python3 -c "import socket,sys;socket.socket(socket.AF_INET,socket.SOCK_DGRAM).sendto(sys.argv[1].encode(),('20.0.0.7',514))" "<189>$1"; }
echo "$Y;08:00;12:00" > "$RUN/siem/examens.csv"
send "date=$Y time=23:40:00 devname=\"FG-CAMPUS-A\" logid=\"0000000013\" type=\"traffic\" subtype=\"forward\" srcip=35.0.0.10 dstip=10.0.0.10 dstport=8443 policyid=301 policyname=\"ADM_vers_SCOL\" action=\"accept\" user=\"adm1\""
send "date=$Y time=12:45:00 devname=\"FG-CAMPUS-A\" logid=\"0000000013\" type=\"traffic\" subtype=\"forward\" srcip=45.0.0.10 dstip=8.8.8.8 dstport=443 policyid=402 policyname=\"SALLES_MODE_EXAMEN_REFUS\" action=\"deny\""
send "date=$Y time=02:10:00 devname=\"FG-CAMPUS-A\" logid=\"0100032001\" type=\"event\" subtype=\"system\" logdesc=\"Admin login successful\" user=\"itadmin\" ui=\"https(20.0.0.10)\" action=\"login\" status=\"success\""
for i in 1 2 3 4 5; do send "date=$J time=10:0$i:00 devname=\"FG-CAMPUS-A\" logid=\"0101037124\" type=\"event\" subtype=\"vpn\" logdesc=\"IPsec phase 1 error\" remip=8.8.8.8 action=\"negotiate\" status=\"negotiate_error\""; done
send "date=$J time=10:10:00 devname=\"FG-CAMPUS-A\" logid=\"0000000013\" type=\"traffic\" subtype=\"forward\" srcip=48.0.0.10 dstip=8.8.8.8 dstport=443 dstintfrole=\"wan\" policyid=502 action=\"close\" sentbyte=900000000"
sleep 2
X siem true; python3 "$SRV/siem/siem_alertes.py" --conf "$RUN/siem/siem.json" "$FGLOG" > "$RUN/siem/alertes_run.txt" 2>/dev/null
for a in A1_COMPTE_ENS_DEPUIS_VLAN_ETU A2_PARTAGE_COMPTE_ENS A3_BALAYAGE_ETUDIANT A4_SCOL_HORS_HORAIRES A5_EXAMEN_ACTIF_APRES_FIN A6_ADMIN_HORS_HORAIRES A7_ECHECS_VPN_REPETES A8_VOLUME_SORTANT_ANORMAL; do
  l=$(grep -m1 " $a " "$RUN/siem/alertes_run.txt"); [ -n "$l" ]; res "${a%%_*}" "Alerte SIEM $a" OK $? "$(echo "$l" | cut -c1-200)"
done
grep -q 'hodan-radius action=accept user="prof1"' "$RUN/siem/log/annuaire.log"; res T69 "Journalisation des connexions MFA (RADIUS -> SIEM)" OK $? "$(grep -m1 'hodan-radius' "$RUN/siem/log/annuaire.log" | cut -c1-150)"
c=$(grep -c 'policyid=0 ' "$FGLOG"); [ "$c" -gt 0 ]; res T70 "Refus implicite journalisé" OK $? "$c lignes policyid=0 dans le SIEM"

section "P. PKI — RÉVOCATION D'UN CERTIFICAT IPsec"
PKI_DIR=$PKI bash "$SRV/pki/pki_hodan.sh" revoke FG-CAMPUS-VPN >/dev/null
cp "$PKI/crl/hodan.crl" "$RUN/ipsec/fgcalc/x509crl/hodan.crl"
"$LAB/ipsec_lab.sh" sw fgcalc --flush-certs >/dev/null 2>&1
"$LAB/ipsec_lab.sh" sw fgcalc --load-creds --clear >/dev/null 2>&1
"$LAB/ipsec_lab.sh" sw fg --terminate --ike VPN_CALCUL --timeout 5 >/dev/null 2>&1
"$LAB/ipsec_lab.sh" sw fg --initiate --child RECH --timeout 10 >/dev/null 2>&1; rc=$?
res T71 "Tunnel recherche après révocation du certificat FG-CAMPUS-VPN" KO $rc "$(grep -E 'revoked' "$RUN/ipsec/fgcalc/charon.log" | tail -1 | cut -c1-120) / FG-CAMPUS : $(grep -c AUTHENTICATION_FAILED "$RUN/ipsec/fg/charon.log") AUTHENTICATION_FAILED"

log ""; log "TOTAL : $PASS PASS / $FAIL FAIL  ($((PASS+FAIL)) tests)"
