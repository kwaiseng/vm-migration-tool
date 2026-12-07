// Builds the KubeVirt VirtualMachine object for a migrated VM.
// Pure function: no I/O, easy to unit-test and to tweak.
//
// First-boot settings: SATA disk + e1000e NIC (Windows has no virtio drivers yet)
// and the virtio-win CD attached so drivers can be installed in the guest.

import { config } from "../config.js";
import type { SourceVMDetail } from "../../../shared/types.js";

export interface ManifestInput {
  name: string;
  namespace: string;
  ipv4: string;
  mac: string;
  diskClaim: string;
  source: SourceVMDetail;
}

export function buildVirtualMachine({ name, namespace, ipv4, mac, diskClaim, source }: ManifestInput) {
  const isWindows = /win/i.test(source.guestOS);
  const efi = source.firmware === "EFI";

  return {
    apiVersion: "kubevirt.io/v1",
    kind: "VirtualMachine",
    metadata: {
      name,
      namespace,
      labels: { "migrated-from": "vmware" },
      annotations: { "vm-migrator/source": `${source.name} (${source.id}, ${source.guestOS})` },
    },
    spec: {
      runStrategy: "Halted",
      template: {
        metadata: {
          annotations: {
            "privnet.isovalent.com/network-attachment": JSON.stringify(
              { network: namespace, subnet: config.manifest.subnet, ipv4, mac },
              null,
              2,
            ),
            "container.apparmor.security.beta.kubernetes.io/compute": "unconfined",
          },
          labels: { app: config.manifest.appLabel, "kubevirt.io/domain": name },
        },
        spec: {
          domain: {
            cpu: { cores: source.cpuCount },
            memory: { guest: `${source.memoryMiB}Mi` },
            firmware: { bootloader: efi ? { efi: { secureBoot: true } } : { bios: {} } },
            features: {
              acpi: {},
              apic: {},
              smm: {},
              ...(isWindows && {
                hyperv: {
                  relaxed: {},
                  vapic: {},
                  spinlocks: { spinlocks: 8191 },
                  vpindex: {},
                  runtime: {},
                  synic: {},
                  reset: {},
                  frequencies: {},
                },
              }),
            },
            clock: {
              utc: {},
              timer: {
                hpet: { present: false },
                pit: { tickPolicy: "delay" },
                rtc: { tickPolicy: "catchup" },
                ...(isWindows && { hyperv: {} }),
              },
            },
            devices: {
              tpm: { persistent: false },
              disks: [
                { name: "rootdisk", disk: { bus: "sata" }, bootOrder: 1 },
                { name: "virtiocd", cdrom: { bus: "sata" } },
              ],
              interfaces: [{ name: "default", bridge: {}, model: "e1000e", macAddress: mac }],
              inputs: [{ type: "tablet", bus: "usb", name: "tablet" }],
            },
          },
          networks: [{ name: "default", pod: {} }],
          volumes: [
            { name: "rootdisk", persistentVolumeClaim: { claimName: diskClaim } },
            { name: "virtiocd", containerDisk: { image: config.manifest.virtioImage } },
          ],
        },
      },
    },
  };
}
