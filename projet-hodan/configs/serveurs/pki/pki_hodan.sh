#!/bin/bash
# =====================================================================
# SRV-CA (20.0.0.6) — PKI interne Université Hodan (openssl)
# Usage :  ./pki_hodan.sh init            -> crée la CA + tous les certificats
#          ./pki_hodan.sh revoke <nom>    -> révoque un certificat + publie la CRL
#          ./pki_hodan.sh crl             -> régénère la CRL
# Sortie : ./pki/  (ca-hodan.crt à importer partout comme CA de confiance)
# =====================================================================
set -euo pipefail
D=${PKI_DIR:-./pki}
P12PASS=${P12PASS:-ChangeMe-P12!}
mkdir -p "$D"/{certs,private,newcerts,crl}; chmod 700 "$D/private"
cd "$D"
[ -f index.txt ] || touch index.txt
[ -f serial ] || echo 1000 > serial
[ -f crlnumber ] || echo 1000 > crlnumber
cat > openssl.cnf <<CNF
[ ca ]
default_ca = CA_HODAN
[ CA_HODAN ]
dir = .
database = ./index.txt
new_certs_dir = ./newcerts
certificate = ./certs/ca-hodan.crt
private_key = ./private/ca-hodan.key
serial = ./serial
crlnumber = ./crlnumber
crl = ./crl/hodan.crl
default_md = sha256
default_days = 825
default_crl_days = 7
policy = pol
copy_extensions = copy
unique_subject = no
crl_extensions = crl_ext
[ pol ]
organizationName = optional
commonName = supplied
[ crl_ext ]
authorityKeyIdentifier = keyid:always
[ v3_ca ]
basicConstraints = critical,CA:true
keyUsage = critical,keyCertSign,cRLSign
subjectKeyIdentifier = hash
[ v3_srv ]
basicConstraints = CA:false
keyUsage = critical,digitalSignature,keyEncipherment
extendedKeyUsage = serverAuth,clientAuth
subjectKeyIdentifier = hash
authorityKeyIdentifier = keyid
crlDistributionPoints = URI:http://20.0.0.6/hodan.crl
CNF

emit() { # nom CN SAN
  local n=$1 cn=$2 san=$3
  openssl req -new -newkey rsa:2048 -nodes -keyout private/$n.key -out certs/$n.csr \
     -subj "/O=Universite Hodan/CN=$cn" -addext "subjectAltName=$san" 2>/dev/null
  openssl ca -batch -config openssl.cnf -extensions v3_srv -in certs/$n.csr -out certs/$n.crt -notext 2>/dev/null
  openssl pkcs12 -export -in certs/$n.crt -inkey private/$n.key -certfile certs/ca-hodan.crt \
     -name "$n" -out certs/$n.p12 -passout pass:"$P12PASS"
  echo "  [OK] $n  (CN=$cn)"
}

case "${1:-init}" in
init)
  if [ ! -f certs/ca-hodan.crt ]; then
    openssl req -x509 -new -newkey rsa:4096 -nodes -days 3650 -keyout private/ca-hodan.key \
      -out certs/ca-hodan.crt -subj "/O=Universite Hodan/CN=CA Hodan Racine" \
      -config openssl.cnf -extensions v3_ca 2>/dev/null
    echo "  [OK] CA racine : certs/ca-hodan.crt"
  fi
  emit FG-CAMPUS-VPN  FG-CAMPUS  "DNS:fg-campus.hodan.edu,IP:193.0.0.1,IP:172.0.0.1,IP:20.0.0.254"
  emit FG-CAMPUS-ADMIN fg-campus.hodan.edu "DNS:fg-campus.hodan.edu,IP:20.0.0.254"
  emit FG-CALCUL-VPN  FG-CALCUL  "DNS:fg-calcul.partenaire.test,IP:193.0.0.90"
  emit FG-CAMPUS2-ADMIN fg-c2.hodan.edu "DNS:fg-c2.hodan.edu,IP:10.0.50.254"
  emit SRV-LDAP       ldap.hodan.edu "DNS:ldap.hodan.edu,IP:20.0.0.5"
  emit SRV-MOODLE     moodle.hodan.edu "DNS:moodle.hodan.edu,IP:60.0.0.10,IP:193.0.0.2"
  emit SRV-MAIL       mail.hodan.edu "DNS:mail.hodan.edu,IP:60.0.0.11,IP:193.0.0.3"
  emit SRV-SCOL       scol.hodan.edu "DNS:scol.hodan.edu,IP:10.0.0.10"
  emit SRV-EXAM       exam.hodan.edu "DNS:exam.hodan.edu,IP:10.0.0.20"
  openssl ca -config openssl.cnf -gencrl -out crl/hodan.crl 2>/dev/null
  echo "  [OK] CRL : crl/hodan.crl"
  ;;
revoke)
  n=$2
  openssl ca -config openssl.cnf -revoke certs/$n.crt -crl_reason keyCompromise 2>/dev/null
  openssl ca -config openssl.cnf -gencrl -out crl/hodan.crl 2>/dev/null
  echo "  [OK] $n révoqué, CRL régénérée (publier crl/hodan.crl sur http://20.0.0.6/hodan.crl"
  echo "       et l'importer dans les FortiGate : System > Certificates > Import > CRL)"
  ;;
crl) openssl ca -config openssl.cnf -gencrl -out crl/hodan.crl 2>/dev/null ;;
esac
