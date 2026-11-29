#!/bin/bash
# SRV-LDAP (Debian 12) — installation OpenLDAP + LDAPS
set -e
export DEBIAN_FRONTEND=noninteractive
echo "slapd slapd/domain string hodan.edu" | debconf-set-selections
echo "slapd shared/organization string Universite Hodan" | debconf-set-selections
echo "slapd slapd/password1 password ChangeMe-LdapAdmin!" | debconf-set-selections
echo "slapd slapd/password2 password ChangeMe-LdapAdmin!" | debconf-set-selections
apt-get install -y slapd ldap-utils
ldapmodify -Y EXTERNAL -H ldapi:/// -f 01_memberof.ldif
ldapadd    -Y EXTERNAL -H ldapi:/// -f 02_schema_hodan.ldif
ldapadd -x -D cn=admin,dc=hodan,dc=edu -w 'ChangeMe-LdapAdmin!' -f 04_annuaire.ldif
ldapmodify -Y EXTERNAL -H ldapi:/// -f 03_acl.ldif
# LDAPS : certificats émis par SRV-CA (pki_hodan.sh) copiés dans /etc/ldap/tls
install -d -o openldap /etc/ldap/tls
cp ca-hodan.crt SRV-LDAP.crt SRV-LDAP.key /etc/ldap/tls/ && chown openldap /etc/ldap/tls/*
cat > /tmp/tls.ldif <<L
dn: cn=config
changetype: modify
replace: olcTLSCACertificateFile
olcTLSCACertificateFile: /etc/ldap/tls/ca-hodan.crt
-
replace: olcTLSCertificateFile
olcTLSCertificateFile: /etc/ldap/tls/SRV-LDAP.crt
-
replace: olcTLSCertificateKeyFile
olcTLSCertificateKeyFile: /etc/ldap/tls/SRV-LDAP.key
L
ldapmodify -Y EXTERNAL -H ldapi:/// -f /tmp/tls.ldif
sed -i 's|^SLAPD_SERVICES=.*|SLAPD_SERVICES="ldap:/// ldaps:/// ldapi:///"|' /etc/default/slapd
systemctl restart slapd
# Journaliser toute connexion vers le SIEM
echo 'local4.* @20.0.0.7:514' > /etc/rsyslog.d/90-siem.conf; systemctl restart rsyslog
