#!/bin/bash
# Log in to the iSCSI LUN, lock it read-only, and mount the VMFS6 datastore.
# Usage: sudo TARGET=iqn... PORTAL=192.168.20.56 scripts/vmfs-mount.sh
set -e
TARGET=${TARGET:-iqn.2005-10.org.freenas.ctl:jumbo}
PORTAL=${PORTAL:-192.168.20.56}
LUN=${LUN:-0}
MOUNT=${VMFS_MOUNT:-/mnt/vmfs}
DEV=/dev/disk/by-path/ip-${PORTAL}:3260-iscsi-${TARGET}-lun-${LUN}
PART=${DEV}-part1

iscsiadm -m session 2>/dev/null | grep -q "$TARGET" || iscsiadm -m node -T "$TARGET" -p "$PORTAL" --login
udevadm settle
blockdev --setro "$DEV" "$PART"
[ "$(blockdev --getro "$PART")" = "1" ] || { echo "not read-only, aborting"; exit 1; }
mkdir -p "$MOUNT"
mountpoint -q "$MOUNT" || vmfs6-fuse "$PART" "$MOUNT"
ls "$MOUNT"
