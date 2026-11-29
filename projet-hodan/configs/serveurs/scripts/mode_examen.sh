#!/bin/bash
# =====================================================================
# Pilotage / vérification du mode examen via l'API FortiGate (runbook)
#  ./mode_examen.sh statut                 -> horaires SCH_EXAMEN + compteurs règle 402
#  ./mode_examen.sh planifier 14:00 16:00  -> session d'examen aujourd'hui (campus 1 + 2)
#  ./mode_examen.sh normal                 -> remet le créneau standard 08:00-12:00
# Pensez à ajuster aussi SCH_HORS_EXAMEN_* pour qu'il n'y ait pas de recouvrement.
# =====================================================================
set -euo pipefail
FG=${FG:-20.0.0.254:4443}; J=$(awk '$1=="FG-CAMPUS"{print $3}' /etc/hodan/api_tokens)
API() { curl -sf --cacert /etc/hodan/ca-hodan.crt -H "Authorization: Bearer $J" "$@"; }
case "$1" in
 statut)
   API "https://$FG/api/v2/cmdb/firewall.schedule/recurring/SCH_EXAMEN" | python3 -m json.tool | grep -E '"(start|end|day)"'
   API "https://$FG/api/v2/monitor/firewall/policy?policyid=402" | python3 -m json.tool | grep -E '"(hit_count|last_used)"' ;;
 planifier)
   API -X PUT "https://$FG/api/v2/cmdb/firewall.schedule/recurring/SCH_EXAMEN" -d "{\"start\":\"$2\",\"end\":\"$3\"}"
   API -X PUT "https://$FG/api/v2/cmdb/firewall.schedule/recurring/SCH_HORS_EXAMEN_NUIT_MATIN" -d "{\"start\":\"00:00\",\"end\":\"$2\"}"
   API -X PUT "https://$FG/api/v2/cmdb/firewall.schedule/recurring/SCH_HORS_EXAMEN_APRES_MIDI" -d "{\"start\":\"$3\",\"end\":\"23:59\"}"
   echo "$(date +%F);$2;$3" >> /etc/hodan/examens.csv   # calendrier SIEM (alerte A5)
   echo "Mode examen planifié $2-$3" ;;
 normal)
   API -X PUT "https://$FG/api/v2/cmdb/firewall.schedule/recurring/SCH_EXAMEN" -d '{"start":"08:00","end":"12:00"}'
   API -X PUT "https://$FG/api/v2/cmdb/firewall.schedule/recurring/SCH_HORS_EXAMEN_NUIT_MATIN" -d '{"start":"00:00","end":"08:00"}'
   API -X PUT "https://$FG/api/v2/cmdb/firewall.schedule/recurring/SCH_HORS_EXAMEN_APRES_MIDI" -d '{"start":"12:00","end":"23:59"}' ;;
esac
