// Power actions on source VMs.

import { vcPost } from "./client.js";
import type { PowerAction } from "../../../shared/types.js";

/**
 * shutdown = graceful guest OS shutdown (needs VMware Tools running in the guest).
 * poweroff = hard power off, like pulling the plug.
 * Both return as soon as vCenter accepts the request; the guest shutdown itself
 * completes asynchronously — poll the VM's power state to see it finish.
 */
export async function powerAction(id: string, action: PowerAction): Promise<void> {
  const vm = encodeURIComponent(id);
  if (action === "shutdown") return vcPost(`/api/vcenter/vm/${vm}/guest/power?action=shutdown`);
  if (action === "poweroff") return vcPost(`/api/vcenter/vm/${vm}/power?action=stop`);
  throw new Error(`Unknown power action: ${action}`);
}
