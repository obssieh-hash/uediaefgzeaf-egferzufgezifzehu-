#!/bin/bash
# Arrêt complet du labo
for p in /usr/lib/ipsec/charon slapd freeradius rsyslogd dnsmasq svc.py portail.py fgt_logger.py siem_alertes.py iperf3; do
  pkill -f "$p" 2>/dev/null
done
sleep 1
for n in $(ip netns list | awk '{print $1}'); do ip netns del "$n"; done
rm -rf /tmp/hl
echo "labo arrêté"
