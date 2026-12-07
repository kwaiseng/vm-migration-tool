// Low-level vSphere Automation REST client (vSphere 7.0U2+ / 8.x, /api endpoints).
// Handles session login, re-login on expiry, and self-signed certificates.

import { Agent, fetch } from "undici";
import { config } from "../config.js";

const { url, username, password, insecure } = config.vcenter;
const dispatcher = new Agent({ connect: { rejectUnauthorized: !insecure } });

let sessionId: string | null = null;

async function login(): Promise<string> {
  const auth = Buffer.from(`${username}:${password}`).toString("base64");
  const res = await fetch(`${url}/api/session`, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}` },
    dispatcher,
  });
  if (!res.ok) throw new Error(`vCenter login failed: HTTP ${res.status}`);
  sessionId = (await res.json()) as string;
  return sessionId;
}

/** Call a vCenter API path. Retries once on 401 (expired session). */
async function vcRequest(method: "GET" | "POST", path: string) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const sid = sessionId ?? (await login());
    const res = await fetch(`${url}${path}`, {
      method,
      headers: { "vmware-api-session-id": sid },
      dispatcher,
    });
    if (res.status === 401) {
      sessionId = null; // expired — log in again
      continue;
    }
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`vCenter ${method} ${path} failed: HTTP ${res.status} ${vcErrorMessage(body)}`);
    }
    return res;
  }
  throw new Error("vCenter session could not be established");
}

/** Pull the human-readable message out of a vSphere error body if there is one. */
function vcErrorMessage(body: string): string {
  try {
    const j = JSON.parse(body);
    return j?.messages?.[0]?.default_message ?? body.slice(0, 200);
  } catch {
    return body.slice(0, 200);
  }
}

export async function vcGet<T>(path: string): Promise<T> {
  const res = await vcRequest("GET", path);
  return (await res.json()) as T;
}

export async function vcPost(path: string): Promise<void> {
  await vcRequest("POST", path);
}
