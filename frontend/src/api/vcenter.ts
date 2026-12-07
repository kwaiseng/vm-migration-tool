import { apiGet, apiPost } from "./client";
import type { SourceVMSummary, SourceVMDetail, PowerAction } from "../../../shared/types";

export const listSourceVMs = () => apiGet<SourceVMSummary[]>("/api/vcenter/vms");
export const getSourceVM = (id: string) => apiGet<SourceVMDetail>(`/api/vcenter/vms/${encodeURIComponent(id)}`);
export const powerSourceVM = (id: string, action: PowerAction) =>
  apiPost<{ ok: true }>(`/api/vcenter/vms/${encodeURIComponent(id)}/power`, { action });
