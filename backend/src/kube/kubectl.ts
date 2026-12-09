// Thin wrapper around kubectl. Uses whatever kubeconfig kubectl already uses
// (KUBECONFIG env or ~/.kube/config), so there is no k8s client library to keep
// in sync with the cluster — and every call is a command you can run by hand.

import { spawn } from "node:child_process";
import { config } from "../config.js";

export function kubectl(args: string[], stdin?: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn(config.kubectl, args, { stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("error", (e) => reject(new Error(`kubectl not runnable: ${e.message}`)));
    p.on("close", (code) =>
      code === 0 ? resolve(out) : reject(new Error(`kubectl ${args.slice(0, 3).join(" ")}: ${err.trim()}`)),
    );
    p.stdin.end(stdin ?? "");
  });
}

/** kubectl create -f - (fails if the object already exists — intentional). */
export async function createObject<T = unknown>(obj: object): Promise<T> {
  return JSON.parse(await kubectl(["create", "-o", "json", "-f", "-"], JSON.stringify(obj))) as T;
}

/** kubectl get <kind> <name> -n <ns> -o json; returns null if not found. */
export async function getObject<T = unknown>(kind: string, name: string, namespace: string): Promise<T | null> {
  try {
    return JSON.parse(await kubectl(["get", kind, name, "-n", namespace, "-o", "json"])) as T;
  } catch (e) {
    if (/NotFound|not found/.test((e as Error).message)) return null;
    throw e;
  }
}

/** kubectl get <kind> --all-namespaces -o json → items. */
export async function listAllNamespaces<T = unknown>(kind: string): Promise<T[]> {
  const out = JSON.parse(await kubectl(["get", kind, "--all-namespaces", "-o", "json"])) as { items: T[] };
  return out.items ?? [];
}

/** kubectl patch <kind> <name> -n <ns> --type merge -p <patch>. */
export async function mergePatch(kind: string, name: string, namespace: string, patch: object): Promise<void> {
  await kubectl(["patch", kind, name, "-n", namespace, "--type", "merge", "-p", JSON.stringify(patch)]);
}

/** kubectl delete <kind> <name> -n <ns> --wait=false; ignores NotFound. */
export async function deleteObject(kind: string, name: string, namespace: string): Promise<void> {
  await kubectl(["delete", kind, name, "-n", namespace, "--ignore-not-found", "--wait=false"]);
}
