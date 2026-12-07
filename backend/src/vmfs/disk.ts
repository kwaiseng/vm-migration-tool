// Locates a VM's raw disk data on the read-only VMFS mount.
//
// vCenter reports the small descriptor ("Win2025-Svr-1.vmdk"). Its extent line
// names the real data file, e.g.:   RW 188743680 VMFS "Win2025-Svr-1-flat.vmdk"
// The -flat.vmdk is a raw disk image and can be uploaded to CDI as-is.

import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { config } from "../config.js";

export interface FlatDisk {
  path: string;
  sizeBytes: number;
}

/** Parse the extent line(s) of a VMDK descriptor. Exported for tests. */
export function parseDescriptorExtents(descriptor: string): { type: string; file: string }[] {
  const extents: { type: string; file: string }[] = [];
  for (const line of descriptor.split(/\r?\n/)) {
    const m = /^\s*(RW|RDONLY|NOACCESS)\s+\d+\s+(\w+)\s+"([^"]+)"/.exec(line);
    if (m) extents.push({ type: m[2], file: m[3] });
  }
  return extents;
}

/** relativePath: "Win2025-Svr-1/Win2025-Svr-1.vmdk" (from vCenter, datastore stripped). */
export async function resolveFlatDisk(relativePath: string): Promise<FlatDisk> {
  const mount = config.vmfsMount;
  const descriptorPath = path.resolve(mount, relativePath);
  if (!descriptorPath.startsWith(path.resolve(mount) + path.sep)) {
    throw new Error(`Refusing path outside ${mount}: ${relativePath}`);
  }

  let descriptor: string;
  try {
    const st = await stat(descriptorPath);
    if (st.size > 64 * 1024) throw new Error("descriptor too large — is this a monolithic VMDK?");
    descriptor = await readFile(descriptorPath, "utf8");
  } catch (e) {
    throw new Error(
      `Cannot read ${descriptorPath}: ${(e as Error).message}. ` +
        `Is the datastore mounted at ${mount} and is the backend running as root?`,
    );
  }

  const extents = parseDescriptorExtents(descriptor);
  if (extents.length !== 1) throw new Error(`Expected 1 extent in descriptor, found ${extents.length}`);
  const { type, file } = extents[0];
  if (type !== "VMFS" && type !== "FLAT") {
    throw new Error(`Unsupported extent type "${type}" (snapshot/sparse disks must be consolidated first)`);
  }

  const flatPath = path.join(path.dirname(descriptorPath), file);
  const { size } = await stat(flatPath);
  return { path: flatPath, sizeBytes: size };
}
