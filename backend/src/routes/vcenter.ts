// HTTP layer only — all logic lives in ../vcenter/.

import { Router } from "express";
import { listVMs, getVM } from "../vcenter/vms.js";
import { powerAction } from "../vcenter/power.js";
import type { PowerAction } from "../../../shared/types.js";

export const vcenterRouter = Router();

vcenterRouter.get("/vms", async (_req, res) => {
  res.json(await listVMs());
});

vcenterRouter.get("/vms/:id", async (req, res) => {
  res.json(await getVM(req.params.id));
});

// POST /api/vcenter/vms/:id/power  { "action": "shutdown" | "poweroff" }
vcenterRouter.post("/vms/:id/power", async (req, res) => {
  const action = req.body?.action as PowerAction;
  if (action !== "shutdown" && action !== "poweroff") {
    res.status(400).json({ error: "action must be 'shutdown' or 'poweroff'" });
    return;
  }
  await powerAction(req.params.id, action);
  res.status(202).json({ ok: true });
});
