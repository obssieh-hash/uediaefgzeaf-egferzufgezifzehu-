#!/bin/bash
# Bascule du mode examen dans le labo = modification de SCH_EXAMEN sur le FortiGate
#   on  : créneau d'examen [maintenant-1 min ; maintenant+60 min]
#   off : créneau d'examen placé hors de l'heure courante
# + schedule-timeout (sessions des salles coupées) + bridage étudiants (shaping-policy 2)
set -e
if [ "$1" = on ]; then
  H1=$(date -d '-1 min' +%H:%M); H2=$(date -d '+60 min' +%H:%M)
else
  H1=$(date -d '+120 min' +%H:%M); H2=$(date -d '+121 min' +%H:%M)
fi
ip netns exec fg nft flush chain inet fg examen
ip netns exec fg nft add rule inet fg examen meta hour \"$H1\"-\"$H2\" log prefix \"FGT=FG-CAMPUS-A p=402 \" drop
ip netns exec fg conntrack -D -s 45.0.0.0/24 >/dev/null 2>&1 || true
ip netns exec fg conntrack -D -s 10.0.51.0/24 >/dev/null 2>&1 || true
for i in vlan40a vlan40b vlan40c; do
  ip netns exec fg tc qdisc del dev $i root 2>/dev/null || true
  if [ "$1" = on ]; then
    ip netns exec fg tc qdisc add dev $i root tbf rate 20mbit burst 64kb latency 100ms
  fi
done
echo "SCH_EXAMEN = $H1-$H2 (mode examen $1)"
