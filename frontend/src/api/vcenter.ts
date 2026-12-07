import { apiGet } from "./client";
import type { SourceVMSummary, SourceVMDetail } from "../../../shared/types";

export const listSourceVMs = () => apiGet<SourceVMSummary[]>("/api/vcenter/vms");
export const getSourceVM = (id: string) => apiGet<SourceVMDetail>(`/api/vcenter/vms/${encodeURIComponent(id)}`);
