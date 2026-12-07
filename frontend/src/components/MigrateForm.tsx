import { useEffect, useState, type FormEvent } from "react";
import type { MigrationJob, SourceVMDetail } from "../../../shared/types";
import { suggestK8sName } from "../../../shared/names";
import { getMigrationDefaults, startMigration } from "../api/migrations";
import { gib } from "../format";

interface Props {
  vm: SourceVMDetail;
  onStarted: (job: MigrationJob) => void;
  onCancel: () => void;
}

export function MigrateForm({ vm, onStarted, onCancel }: Props) {
  const [targetName, setTargetName] = useState(suggestK8sName(vm.name));
  const [namespace, setNamespace] = useState("");
  const [storageClass, setStorageClass] = useState("");
  const [ipv4, setIpv4] = useState("");
  const [mac, setMac] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMigrationDefaults()
      .then((d) => {
        setNamespace(d.namespace);
        setStorageClass(d.storageClass);
      })
      .catch(() => {});
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onStarted(await startMigration({ sourceVmId: vm.id, targetName, namespace, ipv4, mac: mac.toLowerCase() }));
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form className="migrate-form" onSubmit={submit}>
      <h3>Migrate to KubeVirt</h3>
      <label>
        VM name
        <input value={targetName} onChange={(e) => setTargetName(e.target.value)} required />
      </label>
      <label>
        Namespace
        <input value={namespace} onChange={(e) => setNamespace(e.target.value)} required />
      </label>
      <label>
        IPv4
        <input value={ipv4} onChange={(e) => setIpv4(e.target.value)} placeholder="172.16.100.41" required />
      </label>
      <label>
        MAC
        <input value={mac} onChange={(e) => setMac(e.target.value)} placeholder="a6:3a:9e:10:00:41" required />
      </label>
      <p className="muted">
        Disk {gib(vm.disks[0].capacityBytes)} → DataVolume <code>{targetName}-disk</code> on <code>{storageClass}</code>.
        VM is created stopped (SATA + e1000e for first boot).
      </p>
      {error && <div className="error">{error}</div>}
      <div className="actions">
        <button type="submit" className="primary" disabled={busy}>{busy ? "Starting…" : "Start migration"}</button>
        <button type="button" onClick={onCancel} disabled={busy}>Cancel</button>
      </div>
    </form>
  );
}
