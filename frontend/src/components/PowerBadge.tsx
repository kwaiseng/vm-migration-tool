import type { PowerState } from "../../../shared/types";

const LABEL: Record<PowerState, string> = {
  POWERED_ON: "On",
  POWERED_OFF: "Off",
  SUSPENDED: "Suspended",
};

export function PowerBadge({ state }: { state: PowerState }) {
  return <span className={`badge badge-${state.toLowerCase()}`}>{LABEL[state] ?? state}</span>;
}
