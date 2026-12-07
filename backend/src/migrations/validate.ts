// Input validation for migration requests.

import type { MigrationRequest } from "../../../shared/types.js";

const NAME = /^[a-z0-9]([-a-z0-9]{0,50}[a-z0-9])?$/; // RFC 1123, leaves room for "-disk"
const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
const MAC = /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/;

export function validateRequest(r: Partial<MigrationRequest>): MigrationRequest {
  const errors: string[] = [];
  if (!r.sourceVmId) errors.push("sourceVmId is required");
  if (!r.targetName || !NAME.test(r.targetName)) errors.push("name must be lowercase letters, digits and '-' (max 52)");
  if (!r.namespace || !NAME.test(r.namespace)) errors.push("namespace is invalid");
  if (!r.ipv4 || !IPV4.test(r.ipv4)) errors.push("IPv4 address is invalid");
  if (!r.mac || !MAC.test(r.mac)) errors.push("MAC must be lowercase xx:xx:xx:xx:xx:xx");
  if (errors.length) throw Object.assign(new Error(errors.join("; ")), { status: 400 });
  return r as MigrationRequest;
}

