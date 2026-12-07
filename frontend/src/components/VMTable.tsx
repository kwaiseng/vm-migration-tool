import type { SourceVMSummary } from "../../../shared/types";
import { PowerBadge } from "./PowerBadge";
import { memory } from "../format";

interface Props {
  vms: SourceVMSummary[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function VMTable({ vms, selectedId, onSelect }: Props) {
  return (
    <table className="vm-table">
      <thead>
        <tr>
          <th>Name</th>
          <th>Power</th>
          <th>vCPU</th>
          <th>Memory</th>
        </tr>
      </thead>
      <tbody>
        {vms.map((vm) => (
          <tr
            key={vm.id}
            className={vm.id === selectedId ? "selected" : ""}
            onClick={() => onSelect(vm.id)}
          >
            <td>{vm.name}</td>
            <td><PowerBadge state={vm.powerState} /></td>
            <td>{vm.cpuCount}</td>
            <td>{memory(vm.memoryMiB)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
