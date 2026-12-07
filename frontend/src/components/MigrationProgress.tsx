import { useEffect, useState } from "react";
import type { MigrationJob } from "../../../shared/types";
import { getMigration } from "../api/migrations";
import { usePolling } from "../hooks/usePolling";
import { gibPrecise, percent } from "../format";

const ICON = { pending: "○", running: "◐", done: "✓", failed: "✗" } as const;

/** Live view of one migration job; polls every second while it runs. */
export function MigrationProgress({ initial }: { initial: MigrationJob }) {
  const [job, setJob] = useState(initial);
  useEffect(() => setJob(initial), [initial]);

  usePolling(() => getMigration(job.id).then(setJob).catch(() => {}), 1000, job.status === "running");

  const pct = percent(job.bytesDone, job.bytesTotal);
  const uploading = job.steps.find((s) => s.key === "upload")?.status === "running";

  return (
    <div className="migration">
      <div className="migration-head">
        <strong>{job.sourceName}</strong> → <code>{job.request.namespace}/{job.request.targetName}</code>
        <span className={`status status-${job.status}`}>{job.status}</span>
      </div>
      <ol className="steps">
        {job.steps.map((s) => (
          <li key={s.key} className={`step step-${s.status}`}>
            <span className="icon">{ICON[s.status]}</span> {s.label}
            {s.detail && <div className="step-detail"><code>{s.detail}</code></div>}
          </li>
        ))}
      </ol>
      {(uploading || job.bytesDone > 0) && (
        <div className="progress">
          <div className="bar"><div style={{ width: `${pct}%` }} /></div>
          <span className="muted">{gibPrecise(job.bytesDone)} / {gibPrecise(job.bytesTotal)} ({pct}%)</span>
        </div>
      )}
    </div>
  );
}
