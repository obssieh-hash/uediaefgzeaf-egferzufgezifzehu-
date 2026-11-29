#!/bin/bash
# =====================================================================
# Sauvegarde automatisée des FortiGate (sur SRV-SIEM, hors pare-feu)
# cron :  0 */4 * * * root /opt/hodan/sauvegarde_fortigate.sh
# Jetons API dans /etc/hodan/api_tokens (chmod 600) : "NOM IP:PORT JETON"
#   FG-CAMPUS  20.0.0.254:4443 <jeton>
#   FG-CAMPUS2 10.0.50.254:4443 <jeton>
# Restauration sur boîtier vierge : System > Configuration > Restore
#   ou CLI : execute restore config tftp <fichier> <ip_tftp>
# =====================================================================
set -euo pipefail
DST=/srv/sauvegardes/fortigate; mkdir -p "$DST"
while read -r NOM HOTE JETON; do
  [[ -z "$NOM" || "$NOM" == \#* ]] && continue
  F="$DST/${NOM}_$(date +%Y%m%d_%H%M).conf"
  if curl -sf --cacert /etc/hodan/ca-hodan.crt -H "Authorization: Bearer $JETON" \
       "https://$HOTE/api/v2/monitor/system/config/backup?scope=global" -o "$F"; then
    sha256sum "$F" > "$F.sha256"
    logger -n 20.0.0.7 -P 514 "hodan-backup statut=ok equipement=$NOM fichier=$F"
  else
    logger -n 20.0.0.7 -P 514 "hodan-backup statut=ECHEC equipement=$NOM"
  fi
done < /etc/hodan/api_tokens
find "$DST" -name '*.conf*' -mtime +30 -delete
