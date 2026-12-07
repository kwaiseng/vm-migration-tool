// Types shared by backend and frontend. Keep this file dependency-free.

export type PowerState = "POWERED_ON" | "POWERED_OFF" | "SUSPENDED";

/** Row in the source VM table (from the vCenter list call — cheap). */
export interface SourceVMSummary {
  id: string;            // vCenter moref, e.g. "vm-1234"
  name: string;
  powerState: PowerState;
  cpuCount: number;
  memoryMiB: number;
}

export interface SourceDisk {
  label: string;         // "Hard disk 1"
  capacityBytes: number;
  vmdkPath: string;      // "[datastore1] Win2025-Svr-1/Win2025-Svr-1.vmdk"
  datastore: string;     // "datastore1"
  relativePath: string;  // "Win2025-Svr-1/Win2025-Svr-1.vmdk"
}

export interface SourceNIC {
  label: string;
  macAddress: string;
  type: string;          // "E1000E", "VMXNET3", ...
}

/** Full detail for one VM (one extra vCenter call per VM). */
export interface SourceVMDetail extends SourceVMSummary {
  guestOS: string;
  firmware: "EFI" | "BIOS";
  disks: SourceDisk[];
  nics: SourceNIC[];
}

export interface ApiError {
  error: string;
}
