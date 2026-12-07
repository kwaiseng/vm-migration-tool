// Migration jobs: an in-memory list plus the runner that executes the steps.
// Jobs are lost if the backend restarts (the k8s objects it created are not).

import { randomUUID } from "node:crypto";
import type { MigrationJob, MigrationRequest, MigrationStep } from "../../../shared/types.js";
import { getVM } from "../vcenter/vms.js";
import { resolveFlatDisk } from "../vmfs/disk.js";
import { getObject, createObject } from "../kube/kubectl.js";
import { createUploadDataVolume, uploadFile, waitForPhase } from "../transfer/datavolume.js";
import { buildVirtualMachine } from "../manifest/vm.js";

const jobs = new Map<string, MigrationJob>();

export const listJobs = () => [...jobs.values()].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
export const getJob = (id: string) => jobs.get(id);

const STEPS: Pick<MigrationStep, "key" | "label">[] = [
  { key: "validate", label: "Check source VM and target" },
  { key: "datavolume", label: "Create DataVolume" },
  { key: "upload", label: "Upload disk" },
  { key: "import", label: "CDI finalises disk" },
  { key: "manifest", label: "Create VirtualMachine" },
];

/** Creates the job and starts it in the background. Returns immediately. */
export function startMigration(request: MigrationRequest): MigrationJob {
  const running = listJobs().find((j) => j.status === "running" && j.request.sourceVmId === request.sourceVmId);
  if (running) throw Object.assign(new Error("This VM is already being migrated"), { status: 409 });

  const job: MigrationJob = {
    id: randomUUID(),
    request,
    sourceName: request.sourceVmId,
    status: "running",
    steps: STEPS.map((s) => ({ ...s, status: "pending" })),
    bytesTotal: 0,
    bytesDone: 0,
    startedAt: new Date().toISOString(),
  };
  jobs.set(job.id, job);
  run(job).catch(() => {}); // errors are recorded on the job
  return job;
}

async function run(job: MigrationJob) {
  const { request: r } = job;
  const dvName = `${r.targetName}-disk`;
  let current: MigrationStep | undefined;

  const step = async <T>(key: MigrationStep["key"], fn: (s: MigrationStep) => Promise<T>): Promise<T> => {
    current = job.steps.find((s) => s.key === key)!;
    current.status = "running";
    const result = await fn(current);
    current.status = "done";
    return result;
  };

  try {
    const { source, disk } = await step("validate", async (s) => {
      const source = await getVM(r.sourceVmId);
      job.sourceName = source.name;
      if (source.powerState !== "POWERED_OFF") throw new Error(`Source VM is ${source.powerState}; power it off first`);
      if (source.disks.length !== 1) throw new Error(`Only single-disk VMs are supported (has ${source.disks.length})`);
      if (await getObject("datavolume", dvName, r.namespace)) throw new Error(`DataVolume ${r.namespace}/${dvName} already exists`);
      if (await getObject("virtualmachine", r.targetName, r.namespace)) throw new Error(`VirtualMachine ${r.namespace}/${r.targetName} already exists`);
      const disk = await resolveFlatDisk(source.disks[0].relativePath);
      job.bytesTotal = disk.sizeBytes;
      s.detail = disk.path;
      return { source, disk };
    });

    await step("datavolume", async (s) => {
      await createUploadDataVolume(dvName, r.namespace, disk.sizeBytes);
      s.detail = "waiting for upload pod";
      await waitForPhase(dvName, r.namespace, ["UploadReady"], 10 * 60_000);
      s.detail = `${r.namespace}/${dvName}`;
    });

    await step("upload", async () => {
      await uploadFile(dvName, r.namespace, disk.path, disk.sizeBytes, (n) => (job.bytesDone = n));
    });

    await step("import", async () => {
      await waitForPhase(dvName, r.namespace, ["Succeeded"], 60 * 60_000);
    });

    await step("manifest", async (s) => {
      const vm = buildVirtualMachine({
        name: r.targetName,
        namespace: r.namespace,
        ipv4: r.ipv4,
        mac: r.mac,
        diskClaim: dvName,
        source,
      });
      await createObject(vm);
      s.detail = `virtctl start ${r.targetName} -n ${r.namespace}`;
    });

    job.status = "succeeded";
  } catch (e) {
    job.status = "failed";
    job.error = (e as Error).message;
    if (current) {
      current.status = "failed";
      current.detail = job.error;
    }
  } finally {
    job.finishedAt = new Date().toISOString();
  }
}
