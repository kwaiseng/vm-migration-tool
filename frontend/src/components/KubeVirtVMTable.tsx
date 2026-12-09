import type { KubeVirtAction, KubeVirtVM } from "../../../shared/types";

interface Props {
  vms: KubeVirtVM[];
  busyKey: string | null;                 // "<ns>/<name>" of the VM with an action in flight
  onPower: (vm: KubeVirtVM, action: KubeVirtAction) => void;
  onDelete: (vm: KubeVirtVM) => void;
}

export const vmKey = (vm: KubeVirtVM) => `${vm.namespace}/${vm.name}`;

/** Start is offered only when stopped; stop whenever the VM is meant to run. */
const canStart = (vm: KubeVirtVM) => vm.runStrategy === "Halted" || vm.status === "Stopped";
const canStop = (vm: KubeVirtVM) => vm.runStrategy !== "Halted" && vm.status !== "Stopped";

export function KubeVirtVMTable({ vms, busyKey, onPower, onDelete }: Props) {
  return (
    <table className="vm-table kv-table">
      <thead>
        <tr>
          <th>Name</th>
          <th>Namespace</th>
          <th>Status</th>
          <th>vCPU / RAM</th>
          <th>Node</th>
          <th>IP</th>
          <th>Disks</th>
          <th aria-label="Actions" />
        </tr>
      </thead>
      <tbody>
        {vms.map((vm) => {
          const busy = busyKey === vmKey(vm);
          return (
            <tr key={vmKey(vm)}>
              <td>
                {vm.name}
                {vm.migratedFrom && <div className="muted small" title={vm.migratedFrom}>from VMware</div>}
              </td>
              <td>{vm.namespace}</td>
              <td><span className={`badge kv-${vm.status.toLowerCase()}`}>{vm.status}</span></td>
              <td>{vm.cpuCores ?? "–"} / {vm.memory ?? "–"}</td>
              <td>{vm.node ?? "–"}</td>
              <td>{vm.ipAddresses.join(", ") || "–"}</td>
              <td className="small">{vm.disks.map((d) => d.claim).join(", ") || "–"}</td>
              <td className="row-actions">
                <button onClick={() => onPower(vm, "start")} disabled={busy || !canStart(vm)}>Start</button>
                <button onClick={() => onPower(vm, "stop")} disabled={busy || !canStop(vm)}>Stop</button>
                <button className="danger" onClick={() => onDelete(vm)} disabled={busy}>Delete</button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
