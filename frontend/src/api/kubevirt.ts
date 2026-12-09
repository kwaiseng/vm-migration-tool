import { apiGet, apiPost, apiDelete } from "./client";
import type { KubeVirtAction, KubeVirtVM } from "../../../shared/types";

const path = (vm: Pick<KubeVirtVM, "namespace" | "name">) =>
  `/api/kubevirt/vms/${encodeURIComponent(vm.namespace)}/${encodeURIComponent(vm.name)}`;

export const listKubeVirtVMs = () => apiGet<KubeVirtVM[]>("/api/kubevirt/vms");
export const powerKubeVirtVM = (vm: KubeVirtVM, action: KubeVirtAction) =>
  apiPost<{ ok: true }>(`${path(vm)}/power`, { action });
export const deleteKubeVirtVM = (vm: KubeVirtVM, deleteDisks: boolean) =>
  apiDelete<{ deleted: string[] }>(`${path(vm)}?deleteDisks=${deleteDisks}`);
