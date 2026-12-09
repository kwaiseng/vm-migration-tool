// Destination KubeVirt VMs: list (all namespaces), start, stop, delete.

import { getObject, listAllNamespaces, mergePatch, deleteObject } from "../kube/kubectl.js";
import type { KubeVirtVM, KubeVirtAction } from "../../../shared/types.js";

// --- raw shapes (only the fields we use) ---
interface RawVolume {
  name: string;
  persistentVolumeClaim?: { claimName: string };
  dataVolume?: { name: string };
}

interface RawVM {
  metadata: { name: string; namespace: string; creationTimestamp: string; annotations?: Record<string, string> };
  spec: {
    running?: boolean;
    runStrategy?: string;
    template: {
      spec: {
        domain: { cpu?: { cores?: number }; memory?: { guest?: string }; resources?: { requests?: { memory?: string } } };
        volumes?: RawVolume[];
      };
    };
  };
  status?: { printableStatus?: string; ready?: boolean };
}

interface RawVMI {
  metadata: { name: string; namespace: string };
  status?: { nodeName?: string; interfaces?: { ipAddress?: string; ipAddresses?: string[] }[] };
}

const NAME = /^[a-z0-9]([-a-z0-9.]{0,251}[a-z0-9])?$/;
function checkName(name: string, namespace: string) {
  if (!NAME.test(name) || !NAME.test(namespace)) {
    throw Object.assign(new Error("invalid VM name or namespace"), { status: 400 });
  }
}

/** Claim names (PVC or DataVolume) backing a VM's disks. */
function diskClaims(vm: RawVM): { name: string; claim: string }[] {
  return (vm.spec.template.spec.volumes ?? []).flatMap((v) => {
    const claim = v.dataVolume?.name ?? v.persistentVolumeClaim?.claimName;
    return claim ? [{ name: v.name, claim }] : [];
  });
}

export async function listKubeVirtVMs(): Promise<KubeVirtVM[]> {
  const [vms, vmis] = await Promise.all([
    listAllNamespaces<RawVM>("virtualmachines.kubevirt.io"),
    listAllNamespaces<RawVMI>("virtualmachineinstances.kubevirt.io"),
  ]);
  const vmiByKey = new Map(vmis.map((i) => [`${i.metadata.namespace}/${i.metadata.name}`, i]));

  return vms
    .map((vm): KubeVirtVM => {
      const { name, namespace, creationTimestamp, annotations } = vm.metadata;
      const vmi = vmiByKey.get(`${namespace}/${name}`);
      const domain = vm.spec.template.spec.domain;
      const ips = (vmi?.status?.interfaces ?? []).flatMap((i) => i.ipAddresses ?? (i.ipAddress ? [i.ipAddress] : []));
      return {
        name,
        namespace,
        status: vm.status?.printableStatus ?? "Unknown",
        runStrategy: vm.spec.runStrategy ?? (vm.spec.running ? "Always" : "Halted"),
        ready: vm.status?.ready ?? false,
        cpuCores: domain.cpu?.cores ?? null,
        memory: domain.memory?.guest ?? domain.resources?.requests?.memory ?? null,
        node: vmi?.status?.nodeName ?? null,
        ipAddresses: [...new Set(ips)],
        disks: diskClaims(vm),
        migratedFrom: annotations?.["vm-migrator/source"] ?? null,
        createdAt: creationTimestamp,
      };
    })
    .sort((a, b) => a.namespace.localeCompare(b.namespace) || a.name.localeCompare(b.name));
}

/**
 * start = runStrategy Always, stop = runStrategy Halted (same as `virtctl start/stop`).
 * Older VMs that use spec.running get that field toggled instead (the two are mutually exclusive).
 */
export async function setRunState(name: string, namespace: string, action: KubeVirtAction): Promise<void> {
  checkName(name, namespace);
  const vm = await getObject<RawVM>("virtualmachines.kubevirt.io", name, namespace);
  if (!vm) throw Object.assign(new Error(`VirtualMachine ${namespace}/${name} not found`), { status: 404 });

  const on = action === "start";
  const patch = vm.spec.running !== undefined
    ? { spec: { running: on } }
    : { spec: { runStrategy: on ? "Always" : "Halted" } };
  await mergePatch("virtualmachines.kubevirt.io", name, namespace, patch);
}

/**
 * Deletes the VM. With deleteDisks, also deletes each DataVolume/PVC it uses.
 * Note: with a Retain StorageClass (e.g. nfs-vm) the PV and the data on NFS remain
 * until an admin removes them.
 */
export async function deleteKubeVirtVM(name: string, namespace: string, deleteDisks: boolean): Promise<string[]> {
  checkName(name, namespace);
  const vm = await getObject<RawVM>("virtualmachines.kubevirt.io", name, namespace);
  if (!vm) throw Object.assign(new Error(`VirtualMachine ${namespace}/${name} not found`), { status: 404 });

  const deleted = [`virtualmachine/${name}`];
  await deleteObject("virtualmachines.kubevirt.io", name, namespace);

  if (deleteDisks) {
    for (const { claim } of diskClaims(vm)) {
      // Deleting the DataVolume removes its PVC; the PVC delete covers plain PVCs.
      await deleteObject("datavolumes.cdi.kubevirt.io", claim, namespace);
      await deleteObject("persistentvolumeclaim", claim, namespace);
      deleted.push(`disk/${claim}`);
    }
  }
  return deleted;
}
