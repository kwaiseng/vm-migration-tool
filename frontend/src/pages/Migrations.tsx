import { useCallback, useEffect, useState } from "react";
import type { MigrationJob } from "../../../shared/types";
import { listMigrations } from "../api/migrations";
import { usePolling } from "../hooks/usePolling";
import { MigrationProgress } from "../components/MigrationProgress";

/** All migration jobs since the backend started (newest first). */
export function Migrations() {
  const [jobs, setJobs] = useState<MigrationJob[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () => listMigrations().then(setJobs).catch((e: Error) => setError(e.message)),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);
  usePolling(load, 2000, jobs.some((j) => j.status === "running"));

  return (
    <section>
      {error && <div className="error">{error}</div>}
      {jobs.length === 0 && <p className="muted">No migrations yet. Pick a powered-off VM on the vCenter VMs tab.</p>}
      <div className="migration-list">
        {jobs.map((j) => (
          <div className="panel" key={j.id}>
            <MigrationProgress initial={j} />
            <div className="muted">
              Started {new Date(j.startedAt).toLocaleString()}
              {j.finishedAt && ` · finished ${new Date(j.finishedAt).toLocaleString()}`}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
