#!/bin/bash
# IPsec du labo : strongSwan (IKEv2) dans fg, fgc2, fgcalc ; ESP via kernel-libipsec
#  VPN_C2     : FG-CAMPUS 172.0.0.1 <-> FG-CAMPUS2 172.0.0.40 (PSK)
#  VPN_CALCUL : FG-CAMPUS 193.0.0.1 <-> FG-CALCUL 193.0.0.90 (certificats PKI Hodan,
#               sélecteurs 48.0.0.10/32[tcp] <-> 10.0.60.10/32[tcp/22], CRL vérifiée)
set -e
RUN=${RUN:?}; PKI=$RUN/pki; SOCK=/tmp/hl; I=$RUN/ipsec
PROP="aes256-sha256-modp2048"   # FortiGate éval : 3des-sha256 ; production : aes256gcm-prfsha384-ecp384
conf() { # nom
  mkdir -p $I/$1/{x509,x509ca,x509crl,private}
  cp $PKI/certs/ca-hodan.crt $I/$1/x509ca/
  cat > $I/$1/strongswan.conf <<C
charon {
  install_routes = no
  routing_table = 0
  load = random nonce openssl pem pkcs1 pkcs8 x509 revocation constraints pubkey sha1 sha2 hmac aes des kdf gmp kernel-libipsec kernel-netlink socket-default vici updown
  plugins { vici { socket = unix://$SOCK/$1.vici } }
  filelog { journal { path = $I/$1/charon.log
    default = 1
    ike = 1
    cfg = 2
    flush_line = yes
  } }
}
swanctl { load = pem pkcs1 pkcs8 x509 revocation constraints pubkey openssl random }
C
}
sw() { STRONGSWAN_CONF=$I/$1/strongswan.conf SWANCTL_DIR=$I/$1 ip netns exec $1 swanctl "${@:2}" --uri unix://$SOCK/$1.vici; }
start() { ip netns exec $1 sh -c "mount -t tmpfs tmpfs /run && STRONGSWAN_CONF=$I/$1/strongswan.conf exec /usr/lib/ipsec/charon" >/dev/null 2>&1 & }

case "$1" in
up)
  conf fg; conf fgc2; conf fgcalc
  cp $PKI/certs/FG-CAMPUS-VPN.crt $I/fg/x509/;    cp $PKI/private/FG-CAMPUS-VPN.key $I/fg/private/
  cp $PKI/certs/FG-CALCUL-VPN.crt $I/fgcalc/x509/; cp $PKI/private/FG-CALCUL-VPN.key $I/fgcalc/private/
  cp $PKI/crl/hodan.crl $I/fg/x509crl/; cp $PKI/crl/hodan.crl $I/fgcalc/x509crl/
  cat > $I/fg/swanctl.conf <<C
connections {
  VPN_C2 {
    local_addrs = 172.0.0.1
    remote_addrs = 172.0.0.40
    version = 2
    proposals = $PROP
    dpd_delay = 5s
    local { 
      auth = psk
      id = fg-campus
    }
    remote {
      auth = psk
      id = fg-campus2
    }
    children {
      C2_USAGERS {
        local_ts = 10.0.0.0/24,20.0.0.0/24,60.0.0.0/24
        remote_ts = 10.0.50.0/24
        esp_proposals = aes256-sha256
      }
      C2_SALLE {
        local_ts = 0.0.0.0/0
        remote_ts = 10.0.51.0/24
        esp_proposals = aes256-sha256
      }
    }
  }
  VPN_CALCUL {
    local_addrs = 193.0.0.1
    remote_addrs = 193.0.0.90
    version = 2
    proposals = $PROP
    local {
      auth = pubkey
      certs = FG-CAMPUS-VPN.crt
      id = "O=Universite Hodan, CN=FG-CAMPUS"
    }
    remote {
      auth = pubkey
      id = "O=Universite Hodan, CN=FG-CALCUL"
      cacerts = ca-hodan.crt
      revocation = strict
    }
    children {
      RECH {
        local_ts = 48.0.0.10/32[tcp]
        remote_ts = 10.0.60.10/32[tcp/22]
        esp_proposals = aes256-sha256
        start_action = start
      }
    }
  }
}
secrets {
  ike-c2 {
    id-1 = fg-campus
    id-2 = fg-campus2
    secret = "ChangeMe-PSK-Campus2!"
  }
}
C
  cat > $I/fgc2/swanctl.conf <<C
connections {
  VPN_SIEGE {
    local_addrs = 172.0.0.40
    remote_addrs = 172.0.0.1
    version = 2
    proposals = $PROP
    dpd_delay = 5s
    local {
      auth = psk
      id = fg-campus2
    }
    remote {
      auth = psk
      id = fg-campus
    }
    children {
      C2_USAGERS {
        local_ts = 10.0.50.0/24
        remote_ts = 10.0.0.0/24,20.0.0.0/24,60.0.0.0/24
        esp_proposals = aes256-sha256
        start_action = start
      }
      C2_SALLE {
        local_ts = 10.0.51.0/24
        remote_ts = 0.0.0.0/0
        esp_proposals = aes256-sha256
        start_action = start
      }
    }
  }
}
secrets {
  ike-c2 {
    id-1 = fg-campus
    id-2 = fg-campus2
    secret = "ChangeMe-PSK-Campus2!"
  }
}
C
  cat > $I/fgcalc/swanctl.conf <<C
connections {
  VPN_HODAN {
    local_addrs = 193.0.0.90
    remote_addrs = %any
    version = 2
    proposals = $PROP
    local {
      auth = pubkey
      certs = FG-CALCUL-VPN.crt
      id = "O=Universite Hodan, CN=FG-CALCUL"
    }
    remote {
      auth = pubkey
      id = "O=Universite Hodan, CN=FG-CAMPUS"
      cacerts = ca-hodan.crt
      revocation = strict
    }
    children {
      RECH {
        local_ts = 10.0.60.10/32[tcp/22]
        remote_ts = 48.0.0.10/32[tcp]
        esp_proposals = aes256-sha256
      }
    }
  }
}
C
  for n in fg fgcalc fgc2; do start $n; done; sleep 3
  for n in fgcalc fg fgc2; do sw $n --load-all 2>&1 | grep -E "loaded|failed" | grep -v plugin || true; done
  sleep 1; sw fgc2 --initiate --timeout 15 --child C2_USAGERS >/dev/null 2>&1 || true
  sw fgc2 --initiate --timeout 15 --child C2_SALLE >/dev/null 2>&1 || true
  sw fg --initiate --timeout 15 --child RECH >/dev/null 2>&1 || true
  sleep 2
  for n in fg fgc2 fgcalc; do ip -n $n route flush table 220 2>/dev/null || true; ip -n $n rule del lookup 220 2>/dev/null || true; done
  # routes "route-based" (config router static ... set device VPN_xxx)
  ip -n fg route replace 10.0.50.0/23 dev ipsec0
  ip -n fg route replace 10.0.60.10/32 dev ipsec0
  for n in 10.0.0.0/24 20.0.0.0/24 60.0.0.0/24; do ip -n fgc2 route replace $n dev ipsec0; done
  ip -n fgc2 rule add from 10.0.51.0/24 lookup 51 2>/dev/null || true      # config router policy (vlan51 -> VPN_SIEGE)
  ip -n fgc2 route replace default dev ipsec0 table 51
  ip -n fgcalc route replace 48.0.0.10/32 dev ipsec0
  # kernel-libipsec ajoute 0/1 + 128/1 (sélecteur 0.0.0.0/0) : on ne garde que la policy route vlan51
  ip -n fgc2 route del 0.0.0.0/1 dev ipsec0 2>/dev/null || true; ip -n fgc2 route del 128.0.0.0/1 dev ipsec0 2>/dev/null || true
  for n in fg fgc2 fgcalc; do echo "   $n : $(sw $n --list-sas 2>/dev/null | grep -c INSTALLED) CHILD_SA installée(s)"; done ;;
sas) sw "$2" --list-sas ;;
sw) shift; sw "$@" ;;
esac
