// Maps raw vSphere REST responses to our shared types.

import { vcGet } from "./client.js";
import type { SourceVMSummary, SourceVMDetail, SourceDisk, SourceNIC, PowerState } from "../../../shared/types.js";

// --- raw vSphere shapes (only the fields we use) ---
interface RawVMSummary {
  vm: string;
  name: string;
  power_state: PowerState;
  cpu_count?: number;
  memory_size_MiB?: number;
}

interface RawVMInfo {
  name: string;
  power_state: PowerState;
  guest_OS: string;
  boot: { type: "EFI" | "BIOS" };
  cpu: { count: number };
  memory: { size_MiB: number };
  disks: Record<string, { label: string; capacity?: number; backing: { type: string; vmdk_file?: string } }>;
  nics: Record<string, { label: string; mac_address: string; type: string }>;
}

/** "[datastore1] folder/file.vmdk" -> { datastore, relativePath } */
export function parseDatastorePath(p: string): { datastore: string; relativePath: string } {
  const m = /^\[([^\]]+)\]\s*(.+)$/.exec(p);
  if (!m) throw new Error(`Unexpected datastore path: ${p}`);
  return { datastore: m[1], relativePath: m[2] };
}

export async function listVMs(): Promise<SourceVMSummary[]> {
  const raw = await vcGet<RawVMSummary[]>("/api/vcenter/vm");
  return raw
    .map((v) => ({
      id: v.vm,
      name: v.name,
      powerState: v.power_state,
      cpuCount: v.cpu_count ?? 0,
      memoryMiB: v.memory_size_MiB ?? 0,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getVM(id: string): Promise<SourceVMDetail> {
  const v = await vcGet<RawVMInfo>(`/api/vcenter/vm/${encodeURIComponent(id)}`);

  const disks: SourceDisk[] = Object.values(v.disks ?? {})
    .filter((d) => d.backing.type === "VMDK_FILE" && d.backing.vmdk_file)
    .map((d) => ({
      label: d.label,
      capacityBytes: d.capacity ?? 0,
      vmdkPath: d.backing.vmdk_file!,
      ...parseDatastorePath(d.backing.vmdk_file!),
    }));

  const nics: SourceNIC[] = Object.values(v.nics ?? {}).map((n) => ({
    label: n.label,
    macAddress: n.mac_address,
    type: n.type,
  }));

  return {
    id,
    name: v.name,
    powerState: v.power_state,
    cpuCount: v.cpu.count,
    memoryMiB: v.memory.size_MiB,
    guestOS: v.guest_OS,
    firmware: v.boot.type,
    disks,
    nics,
  };
}
