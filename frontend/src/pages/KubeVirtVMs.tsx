import { useCallback, useEffect, useState } from "react";
import type { KubeVirtAction, KubeVirtVM } from "../../../shared/types";
import { listKubeVirtVMs, powerKubeVirtVM, deleteKubeVirtVM } from "../api/kubevirt";
import { usePolling } from "../hooks/usePolling";
import { KubeVirtVMTable, vmKey } from "../components/KubeVirtVMTable";
import { DeleteVMDialog } from "../components/DeleteVMDialog";

const ALL = "__all__";

/** Destination VMs on KubeVirt (all namespaces). Refreshes every 5 s. */
export function KubeVirtVMs() {
  const [vms, setVms] = useState<KubeVirtVM[]>([]);
  const [namespace, setNamespace] = useState(ALL);
  const [filter, setFilter] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<KubeVirtVM | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(
    () =>
      listKubeVirtVMs()
        .then((v) => {
          setVms(v);
          setError(null);
        })
        .catch((e: Error) => setError(e.message))
        .finally(() => setLoading(false)),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);
  usePolling(load, 5000, true);

  // Notices fade after a few seconds; the table itself shows the new state.
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  const power = async (vm: KubeVirtVM, action: KubeVirtAction) => {
    setBusyKey(vmKey(vm));
    setNotice(null);
    try {
      await powerKubeVirtVM(vm, action);
      setNotice(`${action === "start" ? "Starting" : "Stopping"} ${vmKey(vm)}…`);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyKey(null);
    }
  };

  const remove = async (deleteDisks: boolean) => {
    if (!toDelete) return;
    const { deleted } = await deleteKubeVirtVM(toDelete, deleteDisks);
    setNotice(`Deleted ${deleted.join(", ")} in ${toDelete.namespace}`);
    setToDelete(null);
    await load();
  };

  const namespaces = [...new Set(vms.map((v) => v.namespace))].sort();
  const shown = vms.filter(
    (v) => (namespace === ALL || v.namespace === namespace) && v.name.toLowerCase().includes(filter.toLowerCase()),
  );

  return (
    <section>
      <div className="toolbar">
        <select value={namespace} onChange={(e) => setNamespace(e.target.value)} aria-label="Namespace">
          <option value={ALL}>All namespaces</option>
          {namespaces.map((ns) => <option key={ns} value={ns}>{ns}</option>)}
        </select>
        <input placeholder="Filter by name…" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <button onClick={() => load()}>Refresh</button>
        <span className="muted">{loading ? "Loading…" : `${shown.length} of ${vms.length} VMs`}</span>
      </div>

      {error && <div className="error">{error}</div>}
      {notice && <div className="notice">{notice}</div>}

      {!loading && vms.length === 0 && !error ? (
        <p className="muted">No VirtualMachines found in the cluster.</p>
      ) : (
        <KubeVirtVMTable vms={shown} busyKey={busyKey} onPower={power} onDelete={setToDelete} />
      )}

      {toDelete && <DeleteVMDialog vm={toDelete} onConfirm={remove} onCancel={() => setToDelete(null)} />}
    </section>
  );
}
