import { useCallback, useEffect, useState } from "react";
import type { SourceVMSummary } from "../../../shared/types";
import { listSourceVMs } from "../api/vcenter";
import { VMTable } from "../components/VMTable";
import { VMDetailPanel } from "../components/VMDetailPanel";

export function SourceVMs() {
  const [vms, setVms] = useState<SourceVMSummary[]>([]);
  const [filter, setFilter] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    listSourceVMs()
      .then(setVms)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  const shown = vms.filter((v) => v.name.toLowerCase().includes(filter.toLowerCase()));

  return (
    <section>
      <div className="toolbar">
        <input placeholder="Filter by name…" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <button onClick={load} disabled={loading}>{loading ? "Loading…" : "Refresh"}</button>
        <span className="muted">{shown.length} of {vms.length} VMs</span>
      </div>

      {error && <div className="error">{error}</div>}

      <div className="split">
        <VMTable vms={shown} selectedId={selectedId} onSelect={setSelectedId} />
        {selectedId && <VMDetailPanel id={selectedId} onPowerChanged={load} />}
      </div>
    </section>
  );
}
