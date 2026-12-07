import { apiGet, apiPost } from "./client";
import type { MigrationDefaults, MigrationJob, MigrationRequest } from "../../../shared/types";

export const getMigrationDefaults = () => apiGet<MigrationDefaults>("/api/migrations/defaults");
export const listMigrations = () => apiGet<MigrationJob[]>("/api/migrations");
export const getMigration = (id: string) => apiGet<MigrationJob>(`/api/migrations/${id}`);
export const startMigration = (req: MigrationRequest) => apiPost<MigrationJob>("/api/migrations", req);
