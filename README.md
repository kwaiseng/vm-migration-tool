# VM Migrator

Migrate VMware VMs to KubeVirt from a web UI.

## Status

| Milestone | Scope | State |
|---|---|---|
| 1 | List vCenter VMs, view details & migration readiness | ✅ |
| 2 | Shut down / power off source VMs | ✅ |
| 3 | Migrate: stream `-flat.vmdk` → DataVolume (live progress) → VirtualMachine manifest | ✅ |
| 4 | KubeVirt VMs page (all namespaces): start / stop / delete (optionally with disks) | ✅ |

## How a migration works

1. **Check**: source VM is powered off and has exactly one disk; the target DataVolume/VM don't already exist; the disk's `-flat.vmdk` is found on the VMFS mount (via the `.vmdk` descriptor's extent line).
2. **DataVolume**: `<name>-disk` is created with an *upload* source on `STORAGE_CLASS` (RWX, Filesystem, disk size + 10%).
3. **Upload**: the raw `-flat.vmdk` is streamed straight to the CDI upload proxy. No conversion and no local copy. Progress is byte-accurate.
4. **Finalise**: waits for the DataVolume to reach `Succeeded`.
5. **VirtualMachine**: created `Halted`, using the vrf100 template (EFI/BIOS from vCenter, SATA disk + e1000e NIC + virtio-win CD for first boot).

Then start it from the **KubeVirt VMs** tab (or `virtctl start <name> -n <namespace>`).

Jobs are kept in memory. If the backend restarts, the job list is cleared, but the DataVolumes/VMs it created stay in the cluster.

## Layout

```
shared/                    types + helpers used by both sides
backend/src/
  config.ts                env-only configuration
  vcenter/client.ts        vSphere REST session, GET/POST (re-login on expiry)
  vcenter/vms.ts           list / detail → shared types
  vcenter/power.ts         guest shutdown / hard power off
  vmfs/disk.ts             descriptor → -flat.vmdk on the VMFS mount
  kube/kubectl.ts          kubectl create/get wrapper (uses your kubeconfig)
  transfer/datavolume.ts   create upload DV, token, stream to CDI, wait for phase
  manifest/vm.ts           pure VirtualMachine builder (edit the template here)
  kubevirt/vms.ts          list (all namespaces) / start / stop / delete destination VMs
  migrations/validate.ts   request validation
  migrations/jobs.ts       job list + step runner
  routes/                  thin HTTP layer
  server.ts                express app, serves frontend/dist
frontend/src/
  api/                     one file per backend area
  hooks/usePolling.ts
  pages/                   SourceVMs, Migrations, KubeVirtVMs
  components/              VMTable, VMDetailPanel, PowerActions, MigrateForm, MigrationProgress,
                           KubeVirtVMTable, DeleteVMDialog
```

Rule of thumb: **logic lives in backend modules, routes only call them, the frontend only talks to `/api`.**

## KubeVirt VMs tab

- Lists every VirtualMachine in all namespaces, with status, node and IP (from the running VMI). Refreshes every 5 s.
- **Start / Stop** set `runStrategy` to `Always` / `Halted`, the same as `virtctl start/stop`. VMs that use the older `spec.running` field get that field toggled instead.
- **Delete** requires typing the VM name. Disks are kept unless *Also delete its disks* is ticked; then each DataVolume/PVC the VM uses is deleted. With a Retain StorageClass (`nfs-vm`), the PV and the data on NFS stay until an admin removes them.

## Requirements (on the node that runs the backend, e.g. k8-2)

- Node **18.18+** (20 LTS recommended)
- The VMFS datastore mounted read-only at `VMFS_MOUNT` (see `scripts/vmfs-mount.sh`)
- `kubectl` with a kubeconfig that can create DataVolumes and UploadTokenRequests, and list/patch/delete VirtualMachines, VMIs, DataVolumes and PVCs across namespaces
- Network reach from this node to the `cdi-uploadproxy` service ClusterIP (normal on a cluster node). Otherwise set `CDI_UPLOADPROXY_URL`.
- **Root**, because the vmfs6-fuse mount is only readable by root

## Configuration: environment variables only

vCenter credentials are **never** stored in files.

```bash
export VCENTER_URL=https://vcenter.lab.local
export VCENTER_USERNAME='administrator@vsphere.local'
read -rsp 'vCenter password: ' VCENTER_PASSWORD && export VCENTER_PASSWORD && echo
export VCENTER_INSECURE=1                 # self-signed vCenter cert
export KUBECONFIG=$HOME/.kube/config      # so it still works under sudo
```

Optional (defaults shown):

| Variable | Default |
|---|---|
| `PORT` | `3000` |
| `VMFS_MOUNT` | `/mnt/vmfs` |
| `K8S_NAMESPACE` | `vrf100` (form default) |
| `STORAGE_CLASS` | `nfs-vm` |
| `CDI_UPLOADPROXY_URL` | ClusterIP of `svc/cdi-uploadproxy` in ns `cdi` |
| `APP_LABEL` | `vrf100-app1` |
| `PRIVNET_SUBNET` | `subnet-0` |
| `VIRTIO_IMAGE` | `quay.io/kubevirt/virtio-container-disk:v1.9.1` |
| `KUBECTL` | `kubectl` |

Requires vSphere 7.0U2+ (uses the `/api` REST endpoints).

## Run

```bash
npm run install:all
npm run build

# -E keeps the exported variables; PATH keeps node/kubectl visible to root
sudo -E env "PATH=$PATH" npm start
```

Open `http://<node-ip>:3000`.

Development (hot reload): `npm run dev:backend` (as root, same env) and `npm run dev:frontend` → `:5173`.

## Checks

```bash
npm run typecheck
```
