import { useState } from "react";
import type { KubeVirtVM } from "../../../shared/types";

interface Props {
  vm: KubeVirtVM;
  onConfirm: (deleteDisks: boolean) => Promise<void>;
  onCancel: () => void;
}

/** Delete confirmation: user must type the VM name; disks are kept unless ticked. */
export function DeleteVMDialog({ vm, onConfirm, onCancel }: Props) {
  const [typed, setTyped] = useState("");
  const [deleteDisks, setDeleteDisks] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm(deleteDisks);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="delete-title">
      <div className="dialog">
        <h2 id="delete-title">Delete {vm.namespace}/{vm.name}?</h2>
        {vm.status !== "Stopped" && (
          <p className="warn">This VM is <strong>{vm.status}</strong>. Deleting it stops it immediately.</p>
        )}
        <label className="check">
          <input type="checkbox" checked={deleteDisks} onChange={(e) => setDeleteDisks(e.target.checked)} />
          Also delete its disks
        </label>
        {deleteDisks && (
          <p className="muted">
            Will delete: {vm.disks.map((d) => <code key={d.claim}>{d.claim} </code>)}
            {vm.disks.length === 0 && "none"}. On a Retain StorageClass (nfs-vm) the PV and NFS data stay until an admin removes them.
          </p>
        )}
        <label>
          <span>Type <code>{vm.name}</code> to confirm</span>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </label>
        {error && <div className="error">{error}</div>}
        <div className="actions">
          <button className="danger-solid" disabled={typed !== vm.name || busy} onClick={confirm}>
            {busy ? "Deleting…" : "Delete"}
          </button>
          <button onClick={onCancel} disabled={busy}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
