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

  // Read-only VMFS datastore mount (vmfs6-fuse) on this node.
  vmfsMount: optional("VMFS_MOUNT", "/mnt/vmfs"),

  // Kubernetes / KubeVirt target (kubectl must be on PATH with a working kubeconfig).
  kubectl: optional("KUBECTL", "kubectl"),
  namespace: optional("K8S_NAMESPACE", "vrf100"),
  storageClass: optional("STORAGE_CLASS", "nfs-vm"),
  // CDI upload proxy. Empty = use the ClusterIP of svc/cdi-uploadproxy in ns cdi.
  uploadProxyUrl: optional("CDI_UPLOADPROXY_URL", ""),

  // VM manifest defaults (match the existing vrf100 VMs).
  manifest: {
    appLabel: optional("APP_LABEL", "vrf100-app1"),
    subnet: optional("PRIVNET_SUBNET", "subnet-0"),
    virtioImage: optional("VIRTIO_IMAGE", "quay.io/kubevirt/virtio-container-disk:v1.9.1"),
  },
} as const;
