import { useState } from "react";
import type { PowerAction, SourceVMDetail } from "../../../shared/types";
import { powerSourceVM } from "../api/vcenter";

const CONFIRM: Record<PowerAction, string> = {
  shutdown: "Gracefully shut down the guest OS of",
  poweroff: "HARD power off (no guest shutdown, like pulling the plug)",
};

/** Shown for powered-on VMs. Calls onRequested so the parent can watch for power-off. */
export function PowerActions({ vm, onRequested }: { vm: SourceVMDetail; onRequested: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const act = async (action: PowerAction) => {
    if (!window.confirm(`${CONFIRM[action]} "${vm.name}"?`)) return;
    setBusy(true);
    setError(null);
    try {
      await powerSourceVM(vm.id, action);
      onRequested();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="actions">
      <button onClick={() => act("shutdown")} disabled={busy}>Shut down guest</button>
      <button className="danger" onClick={() => act("poweroff")} disabled={busy}>Power off</button>
      {error && <div className="error">{error}</div>}
    </div>
  );
}
