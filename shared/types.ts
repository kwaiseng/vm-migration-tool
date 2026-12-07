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

export type PowerAction = "shutdown" | "poweroff";

// ---------- migrations ----------

export interface MigrationRequest {
  sourceVmId: string;
  targetName: string;    // k8s name, e.g. "win2025-svr-1"
  namespace: string;
  ipv4: string;
  mac: string;           // lowercase xx:xx:xx:xx:xx:xx
}

export type StepStatus = "pending" | "running" | "done" | "failed";

export interface MigrationStep {
  key: "validate" | "datavolume" | "upload" | "import" | "manifest";
  label: string;
  status: StepStatus;
  detail?: string;
}

export interface MigrationJob {
  id: string;
  request: MigrationRequest;
  sourceName: string;
  status: "running" | "succeeded" | "failed";
  steps: MigrationStep[];
  bytesTotal: number;
  bytesDone: number;
  startedAt: string;
  finishedAt?: string;
  error?: string;
}

/** Defaults the migrate form pre-fills from backend config. */
export interface MigrationDefaults {
  namespace: string;
  storageClass: string;
}

export interface ApiError {
  error: string;
}
