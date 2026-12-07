/** "Win2025-Svr_1" -> "win2025-svr-1" (valid Kubernetes name, max 52 chars to leave room for "-disk"). */
export function suggestK8sName(vmName: string): string {
  return vmName.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 52);
}
