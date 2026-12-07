# VM Migrator

Migrate VMware VMs to KubeVirt from a web UI.
Runs on the node that has the VMFS datastore mounted (`/mnt/vmfs`) and a working kubeconfig.

## Status

| Milestone | Scope | State |
|---|---|---|
| 1 | List vCenter VMs, view details & migration readiness | ✅ done |
| 2 | Migrate: stream `-flat.vmdk` → DataVolume with progress | next |
| 3 | Generate + apply VirtualMachine manifest | |
| 4 | KubeVirt VMs page: start / stop | |

## Layout

```
shared/types.ts          types used by both sides
backend/src/
  config.ts              env-only configuration
  vcenter/client.ts      vSphere REST session + GET (re-login on expiry)
  vcenter/vms.ts         list / detail, mapped to shared types
  routes/                thin HTTP layer
  server.ts              express app, serves frontend/dist
frontend/src/
  api/                   one file per backend area
  pages/                 one file per tab
  components/            reusable UI pieces
```

Rule of thumb: **logic lives in backend modules, routes only call them, the frontend only talks to `/api`.**

## Configuration — environment variables only

vCenter credentials are **never** stored in files. Export them in the shell that runs the backend:

```bash
export VCENTER_URL=https://vcenter.lab.local
export VCENTER_USERNAME='administrator@vsphere.local'
read -rsp 'vCenter password: ' VCENTER_PASSWORD && export VCENTER_PASSWORD && echo
export VCENTER_INSECURE=1          # self-signed vCenter cert
```

Optional (defaults shown): `PORT=3000`, `VMFS_MOUNT=/mnt/vmfs`, `K8S_NAMESPACE=vrf100`, `STORAGE_CLASS=nfs-vm`.

Requires vSphere 7.0U2+ (uses the `/api` REST endpoints).

## Run

Needs Node 18.18+ (20 LTS recommended).

```bash
npm run install:all

# production-style: one process on :3000
npm run build && npm start

# development: hot reload (two terminals)
npm run dev:backend     # :3000
npm run dev:frontend    # :5173, proxies /api to :3000
```

Open `http://<node-ip>:3000` (or `:5173` in dev).

## Checks

```bash
npm run typecheck
```
