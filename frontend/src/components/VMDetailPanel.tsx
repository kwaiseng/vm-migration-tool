import { useEffect, useState } from "react";
import type { SourceVMDetail } from "../../../shared/types";
import { getSourceVM } from "../api/vcenter";
import { PowerBadge } from "./PowerBadge";
import { gib, memory } from "../format";

/** Shows full details for one VM and whether it is ready to migrate. */
export function VMDetailPanel({ id }: { id: string }) {
  const [vm, setVm] = useState<SourceVMDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setVm(null);
    setError(null);
    getSourceVM(id).then(setVm).catch((e: Error) => setError(e.message));
  }, [id]);

  if (error) return <aside className="panel error">{error}</aside>;
  if (!vm) return <aside className="panel">Loading…</aside>;

  // Blockers for migration (v1 rules). The Migrate button arrives in milestone 2.
  const blockers: string[] = [];
  if (vm.powerState !== "POWERED_OFF") blockers.push("VM must be powered off");
  if (vm.disks.length !== 1) blockers.push(`Only single-disk VMs supported (has ${vm.disks.length})`);

  return (
    <aside className="panel">
      <h2>{vm.name}</h2>
      <dl>
        <dt>Power</dt><dd><PowerBadge state={vm.powerState} /></dd>
        <dt>Guest OS</dt><dd>{vm.guestOS}</dd>
        <dt>Firmware</dt><dd>{vm.firmware}</dd>
        <dt>vCPU / RAM</dt><dd>{vm.cpuCount} / {memory(vm.memoryMiB)}</dd>
      </dl>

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

      {blockers.length > 0 ? (
        <div className="blockers">
          <strong>Not ready to migrate</strong>
          <ul>{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
        </div>
      ) : (
        <div className="ready">Ready to migrate</div>
      )}
    </aside>
  );
}
