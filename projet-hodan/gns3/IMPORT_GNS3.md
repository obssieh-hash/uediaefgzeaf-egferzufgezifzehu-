# Ouvrir le projet dans GNS3 (2.2.x)

1. **File > Import portable project** → `Universite_Hodan.gns3project`.
2. Les images ne sont pas incluses. Au premier démarrage, GNS3 indique les images manquantes ;
   importez-les (Edit > Preferences) avec **exactement** ces noms, ou changez le nom
   (clic droit sur le nœud > Configure > disque HDA / IOS image) :

| Nœuds | Type | Image attendue | RAM |
|---|---|---|---|
| FAI-1, FAI-2 | Dynamips c3745 | `c3745-adventerprisek9-mz.124-25d.image` | 256 Mo |
| FG-CAMPUS-A, FG-CAMPUS-B, FG-CAMPUS2, FG-CALCUL | QEMU (FortiGate F200 / FortiGate-VM) | `FGT_VM64_KVM-v7.2.8.F-build1639-FORTINET.out.kvm.qcow2` | 2048 Mo, 10 cartes virtio |
| SW-COEUR | QEMU IOSvL2 | `vios_l2-adventerprisek9-m.vmdk.SSA.152-4.0.55.E` | 768 Mo, 16 cartes |
| Serveurs, PC-EXT, PC-ETU1, PC-ENS, PC-RECH, NŒUDS | QEMU Debian | `debian-12-genericcloud-amd64.qcow2` | 512 Mo à 2 Go |
| PC-ETU2/3, PC-ADM, PC-ADM-IT, PC-SALLE, PC-C2, PC-C2-SALLE | VPCS | — | — |
| SW-WAN1/2, SW-DMZ, SW-SALLES, SW-C2, SW-CALC | Ethernet switch | — (VLAN déjà réglés) | — |

3. **Déjà préchargé** : configuration de démarrage de FAI-1 et FAI-2 (Cisco 3745),
   adresses IP des VPCS, VLAN des switchs intégrés, tout le câblage (38 câbles).
4. **À coller à la main** : les configurations FortiGate (`../commandes/03` à `06`),
   SW-COEUR (`../commandes/07`) et les serveurs (`../commandes/10` à `15`).
5. Démarrer par étapes (FAI, switchs, serveurs, puis les FortiGate un par un) : ~14 Go de RAM au total.

Fichier testé : conforme aux schémas officiels GNS3 2.2 (topologie, propriétés de chaque nœud,
ports existants). Il n'a pas été ouvert dans l'interface GNS3 elle-même.
