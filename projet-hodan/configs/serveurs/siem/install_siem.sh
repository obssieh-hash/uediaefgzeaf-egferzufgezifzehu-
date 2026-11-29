#!/bin/bash
# SRV-SIEM (Debian 12) : rsyslog + moteur d'alertes (+ Grafana/Loki optionnel)
set -e
apt-get install -y rsyslog python3 ldap-utils
install -d /var/log/hodan /opt/hodan /etc/hodan
cp 10-hodan-siem.conf /etc/rsyslog.d/ && systemctl restart rsyslog
cp siem_alertes.py /opt/hodan/ && chmod +x /opt/hodan/siem_alertes.py
touch /var/log/hodan/fortigate.log
# Liste des enseignants rafraîchie chaque 5 min depuis l'annuaire
cat > /etc/cron.d/hodan-enseignants <<C
*/5 * * * * root ldapsearch -LLL -x -H ldap://20.0.0.5 -D cn=fortigate,ou=services,dc=hodan,dc=edu -w 'ChangeMe-LdapBind!' -b ou=personnes,dc=hodan,dc=edu '(memberOf=cn=GRP_ENS,ou=groupes,dc=hodan,dc=edu)' uid | awk '/^uid:/{print \$2}' > /etc/hodan/enseignants.txt
C
# Calendrier officiel des examens (alerte A5)
echo "# date;debut;fin" > /etc/hodan/examens.csv
cp siem-alertes.service /etc/systemd/system/ && systemctl daemon-reload && systemctl enable --now siem-alertes
