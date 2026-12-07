import { useCallback, useEffect, useState } from "react";
import type { MigrationJob, SourceVMDetail } from "../../../shared/types";
import { getSourceVM } from "../api/vcenter";
import { usePolling } from "../hooks/usePolling";
import { PowerBadge } from "./PowerBadge";
import { PowerActions } from "./PowerActions";
import { MigrateForm } from "./MigrateForm";
import { MigrationProgress } from "./MigrationProgress";
import { gib, memory } from "../format";

interface Props {
  id: string;
  onPowerChanged: () => void; // lets the page refresh the table
}

/** Full details for one VM, its power actions, and the migrate flow. */
export function VMDetailPanel({ id, onPowerChanged }: Props) {
  const [vm, setVm] = useState<SourceVMDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [waitingForOff, setWaitingForOff] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [job, setJob] = useState<MigrationJob | null>(null);

  const load = useCallback(() => getSourceVM(id).then(setVm).catch((e: Error) => setError(e.message)), [id]);

  useEffect(() => {
    setVm(null);
    setError(null);
    setShowForm(false);
    setJob(null);
    setWaitingForOff(false);
    load();
  }, [id, load]);

  // After a shutdown request, poll until vCenter reports the VM off.
  usePolling(load, 3000, waitingForOff);
  useEffect(() => {
    if (waitingForOff && vm?.powerState === "POWERED_OFF") {
      setWaitingForOff(false);
      onPowerChanged();
    }
  }, [vm, waitingForOff, onPowerChanged]);

  if (error) return <aside className="panel error">{error}</aside>;
  if (!vm) return <aside className="panel">Loading…</aside>;

  const blockers: string[] = [];
  if (vm.powerState !== "POWERED_OFF") blockers.push("VM must be powered off");
  if (vm.disks.length !== 1) blockers.push(`Only single-disk VMs supported (has ${vm.disks.length})`);

  return (
    <aside className="panel">
      <h2>{vm.name}</h2>
      <dl>
        <dt>Power</dt>
        <dd>
          <PowerBadge state={vm.powerState} />
          {waitingForOff && <span className="muted"> waiting for shutdown…</span>}
        </dd>
        <dt>Guest OS</dt><dd>{vm.guestOS}</dd>
        <dt>Firmware</dt><dd>{vm.firmware}</dd>
        <dt>vCPU / RAM</dt><dd>{vm.cpuCount} / {memory(vm.memoryMiB)}</dd>
      </dl>

      {vm.powerState === "POWERED_ON" && (
        <PowerActions vm={vm} onRequested={() => setWaitingForOff(true)} />
      )}

      <h3>Disks</h3>
      <ul>
        {vm.disks.map((d) => (
          <li key={d.vmdkPath}>
            {d.label}: {gib(d.capacityBytes)}<br />
            <code>{d.vmdkPath}</code>
          </li>
        ))}
      </ul>

      <h3>NICs</h3>
      <ul>
        {vm.nics.map((n) => (
          <li key={n.macAddress}>{n.label}: {n.type} <code>{n.macAddress}</code></li>
        ))}
      </ul>

      {job ? (
        <MigrationProgress initial={job} />
      ) : blockers.length > 0 ? (
        <div className="blockers">
          <strong>Not ready to migrate</strong>
          <ul>{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
        </div>
      ) : showForm ? (
        <MigrateForm vm={vm} onStarted={setJob} onCancel={() => setShowForm(false)} />
      ) : (
        <div className="ready">
          Ready to migrate
          <button className="primary" onClick={() => setShowForm(true)}>Migrate…</button>
        </div>
      )}
    </aside>
  );
}
