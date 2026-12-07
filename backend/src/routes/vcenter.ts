// HTTP layer only — all logic lives in ../vcenter/.

import { Router } from "express";
import { listVMs, getVM } from "../vcenter/vms.js";

export const vcenterRouter = Router();

vcenterRouter.get("/vms", async (_req, res) => {
  res.json(await listVMs());
});

vcenterRouter.get("/vms/:id", async (req, res) => {
  res.json(await getVM(req.params.id));
});
