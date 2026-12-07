// Streams a raw disk file into a new CDI DataVolume via the CDI upload proxy.
// Same mechanism `virtctl image-upload` uses, but in-process so we get exact
// byte-level progress and no port-forward.

import { createReadStream } from "node:fs";
import { Agent, request } from "undici";
import { config } from "../config.js";
import { createObject, getObject } from "../kube/kubectl.js";

interface DataVolume {
  status?: { phase?: string; progress?: string; conditions?: { type: string; status: string; message?: string }[] };
}

const GiB = 1024 ** 3;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// CDI's upload proxy uses a self-signed certificate.
const proxyDispatcher = new Agent({
  connect: { rejectUnauthorized: false },
  headersTimeout: 0, // uploads take a long time; never time out mid-transfer
  bodyTimeout: 0,
});

/** Disk size + ~10% for filesystem overhead on NFS, rounded up to whole GiB. */
export function dataVolumeSize(diskBytes: number): string {
  return `${Math.ceil((diskBytes * 1.1) / GiB)}Gi`;
}

export async function createUploadDataVolume(name: string, namespace: string, diskBytes: number) {
  await createObject({
    apiVersion: "cdi.kubevirt.io/v1beta1",
    kind: "DataVolume",
    metadata: { name, namespace, labels: { "migrated-from": "vmware" } },
    spec: {
      source: { upload: {} },
      storage: {
        accessModes: ["ReadWriteMany"],
        volumeMode: "Filesystem",
        storageClassName: config.storageClass,
        resources: { requests: { storage: dataVolumeSize(diskBytes) } },
      },
    },
  });
}

/** Poll a DataVolume until its phase is one of `want`. Throws on Failed or timeout. */
export async function waitForPhase(name: string, namespace: string, want: string[], timeoutMs: number) {
  const deadline = Date.now() + timeoutMs;
  let phase = "";
  while (Date.now() < deadline) {
    const dv = await getObject<DataVolume>("datavolume", name, namespace);
    phase = dv?.status?.phase ?? "";
    if (want.includes(phase)) return;
    if (phase === "Failed") {
      const msg = dv?.status?.conditions?.find((c) => c.message)?.message ?? "";
      throw new Error(`DataVolume ${name} failed ${msg}`);
    }
    await sleep(3000);
  }
  throw new Error(`Timed out waiting for DataVolume ${name} to reach ${want.join("/")} (last phase: ${phase || "none"})`);
}

async function uploadProxyUrl(): Promise<string> {
  if (config.uploadProxyUrl) return config.uploadProxyUrl.replace(/\/+$/, "");
  const svc = await getObject<{ spec: { clusterIP: string } }>("service", "cdi-uploadproxy", "cdi");
  if (!svc?.spec.clusterIP) throw new Error("svc/cdi-uploadproxy not found in ns cdi; set CDI_UPLOADPROXY_URL");
  return `https://${svc.spec.clusterIP}:443`;
}

async function uploadToken(pvcName: string, namespace: string): Promise<string> {
  const res = await createObject<{ status: { token: string } }>({
    apiVersion: "upload.cdi.kubevirt.io/v1beta1",
    kind: "UploadTokenRequest",
    metadata: { name: pvcName, namespace },
    spec: { pvcName },
  });
  if (!res?.status?.token) throw new Error("CDI did not return an upload token");
  return res.status.token;
}

/** Stream `filePath` to the DataVolume. onProgress(bytesSent) fires as data goes out. */
export async function uploadFile(
  name: string,
  namespace: string,
  filePath: string,
  sizeBytes: number,
  onProgress: (bytes: number) => void,
) {
  const [base, token] = await Promise.all([uploadProxyUrl(), uploadToken(name, namespace)]);

  let sent = 0;
  const stream = createReadStream(filePath, { highWaterMark: 8 * 1024 * 1024 });
  stream.on("data", (chunk) => {
    sent += chunk.length;
    onProgress(sent);
  });

  const res = await request(`${base}/v1beta1/upload-async`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/octet-stream",
      "content-length": String(sizeBytes),
    },
    body: stream,
    dispatcher: proxyDispatcher,
  });
  const text = await res.body.text();
  if (res.statusCode >= 300) throw new Error(`Upload rejected: HTTP ${res.statusCode} ${text.slice(0, 200)}`);
}
