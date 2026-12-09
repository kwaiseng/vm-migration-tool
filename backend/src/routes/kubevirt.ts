// HTTP layer only — all logic lives in ../kubevirt/.

import { Router } from "express";
import { listKubeVirtVMs, setRunState, deleteKubeVirtVM } from "../kubevirt/vms.js";
import type { KubeVirtAction } from "../../../shared/types.js";

export const kubevirtRouter = Router();

kubevirtRouter.get("/vms", async (_req, res) => {
  res.json(await listKubeVirtVMs());
});

// POST /api/kubevirt/vms/:ns/:name/power  { "action": "start" | "stop" }
kubevirtRouter.post("/vms/:ns/:name/power", async (req, res) => {
  const action = req.body?.action as KubeVirtAction;
  if (action !== "start" && action !== "stop") {
    res.status(400).json({ error: "action must be 'start' or 'stop'" });
    return;
  }
  await setRunState(req.params.name, req.params.ns, action);
  res.status(202).json({ ok: true });
});

// DELETE /api/kubevirt/vms/:ns/:name?deleteDisks=true
kubevirtRouter.delete("/vms/:ns/:name", async (req, res) => {
  const deleted = await deleteKubeVirtVM(req.params.name, req.params.ns, req.query.deleteDisks === "true");
  res.json({ deleted });
});
