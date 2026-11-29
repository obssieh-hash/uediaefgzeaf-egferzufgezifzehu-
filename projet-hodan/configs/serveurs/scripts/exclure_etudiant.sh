#!/bin/bash
# =====================================================================
# Exclusion d'un étudiant en < 5 min (exigence avancée 1)
# Exécuté sur SRV-LDAP par l'IT :  ./exclure_etudiant.sh etu1
#  1. retire l'étudiant de GRP_ETU et l'ajoute à GRP_EXCLUS (annuaire)
#     -> toute nouvelle authentification au portail captif échoue
#  2. coupe immédiatement sa session sur le FortiGate (SSH, compte
#     "auto-exclusion" à clé, trusthost 20.0.0.5 uniquement)
#  3. trace l'action vers le SIEM
# =====================================================================
set -euo pipefail
U=$1
BASE="dc=hodan,dc=edu"
FG=${FG:-20.0.0.254}
LDAPW=${LDAPW:-ChangeMe-LdapAdmin!}
T0=$(date +%s)
ldapmodify -x -H ldap://127.0.0.1 -D "cn=admin,$BASE" -w "$LDAPW" <<L
dn: cn=GRP_ETU,ou=groupes,$BASE
changetype: modify
delete: member
member: uid=$U,ou=personnes,$BASE

dn: cn=GRP_EXCLUS,ou=groupes,$BASE
changetype: modify
add: member
member: uid=$U,ou=personnes,$BASE
L
ssh -i /root/.ssh/fg_exclusion -o StrictHostKeyChecking=accept-new auto-exclusion@"$FG" <<C
diagnose firewall auth filter user $U
diagnose firewall auth clear
diagnose firewall auth filter clear
C
logger -p local4.notice -n 20.0.0.7 -P 514 "hodan-radius action=exclusion user=\"$U\" duree=$(( $(date +%s) - T0 ))s"
echo "Etudiant $U exclu et déconnecté en $(( $(date +%s) - T0 )) s"
