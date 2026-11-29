#!/bin/bash
# Services métier légers (Debian/Alpine ou conteneur Docker GNS3)
# Usage : ./services_metier.sh <SRV-MOODLE|SRV-MAIL|SRV-SCOL|SRV-EXAM|PC-EXT|NOEUD>
# Certificats : pki_hodan.sh (copier <NOM>.crt / <NOM>.key dans /etc/ssl/hodan/)
set -e
apt-get install -y nginx openssl >/dev/null 2>&1 || true
mk() { # port nom
cat > /etc/nginx/sites-enabled/$2 <<N
server {
  listen $1 ssl;
  ssl_certificate     /etc/ssl/hodan/$2.crt;
  ssl_certificate_key /etc/ssl/hodan/$2.key;
  access_log syslog:server=20.0.0.7:514,tag=$2;
  location / { return 200 "$2 OK ($1)\n"; }
}
N
}
rm -f /etc/nginx/sites-enabled/default
case "$1" in
  SRV-MOODLE) mk 443 SRV-MOODLE ;;
  SRV-MAIL)   mk 443 SRV-MAIL; apt-get install -y dovecot-imapd ;;   # IMAPS 993
  SRV-SCOL)   mk 8443 SRV-SCOL ;;
  SRV-EXAM)   mk 443 SRV-EXAM ;;
  PC-EXT)     apt-get install -y dnsmasq; mk 443 SRV-MOODLE
              # "Internet" : DNS de test + sites de catégories bloquées
              printf 'address=/casino.test/8.8.8.8\naddress=/torrent.test/8.8.8.8\naddress=/wiki.test/8.8.8.8\n' > /etc/dnsmasq.d/hodan.conf
              systemctl restart dnsmasq ;;
  NOEUD)      apt-get install -y openssh-server ;;
esac
systemctl restart nginx 2>/dev/null || true
