#!/bin/bash
# SRV-LDAP (+RADIUS) — FreeRADIUS 3.2 adossé à OpenLDAP, MFA TOTP
set -e
apt-get install -y freeradius freeradius-ldap freeradius-utils
R=/etc/freeradius/3.0
rm -f $R/sites-enabled/default $R/sites-enabled/inner-tunnel $R/mods-enabled/eap
cp mods-enabled_ldap_hodan    $R/mods-enabled/ldap_hodan
cp mods-enabled_linelog_hodan $R/mods-enabled/linelog_hodan
cp sites-enabled_hodan        $R/sites-enabled/hodan
ln -sf ../mods-available/totp $R/mods-enabled/totp
cat clients.conf >> $R/clients.conf
cat dictionary.hodan >> $R/dictionary
chown -R freerad:freerad $R
freeradius -XC && systemctl restart freeradius
# Test :  radtest prof1 'Prof1-Hodan!<CODE>' 127.0.0.1 0 testing123   (client localhost)
