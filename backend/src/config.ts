// All configuration comes from environment variables only.
// vCenter credentials are never read from or written to any file.

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required environment variable: ${name}`);
  return v;
}

function optional(name: string, fallback: string): string {
  return process.env[name] || fallback;
}

export const config = {
  port: Number(optional("PORT", "3000")),

  vcenter: {
    url: required("VCENTER_URL").replace(/\/+$/, ""), // e.g. https://vcenter.lab.local
    username: required("VCENTER_USERNAME"),
    password: required("VCENTER_PASSWORD"),
    insecure: optional("VCENTER_INSECURE", "0") === "1", // accept self-signed certs
  },

  // Used by later modules (vmfs/, transfer/, manifest/, kubevirt/).
  vmfsMount: optional("VMFS_MOUNT", "/mnt/vmfs"),
  namespace: optional("K8S_NAMESPACE", "vrf100"),
  storageClass: optional("STORAGE_CLASS", "nfs-vm"),
} as const;
