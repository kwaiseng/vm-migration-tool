// HTTP layer only — all logic lives in ../migrations/.

import { Router } from "express";
import { config } from "../config.js";
import { startMigration, listJobs, getJob } from "../migrations/jobs.js";
import { validateRequest } from "../migrations/validate.js";
import type { MigrationDefaults } from "../../../shared/types.js";

export const migrationsRouter = Router();

migrationsRouter.get("/defaults", (_req, res) => {
  const d: MigrationDefaults = { namespace: config.namespace, storageClass: config.storageClass };
  res.json(d);
});

migrationsRouter.get("/", (_req, res) => {
  res.json(listJobs());
});

migrationsRouter.get("/:id", (req, res) => {
  const job = getJob(req.params.id);
  if (!job) {
    res.status(404).json({ error: "migration not found" });
    return;
  }
  res.json(job);
});

migrationsRouter.post("/", (req, res) => {
  const job = startMigration(validateRequest(req.body ?? {}));
  res.status(202).json(job);
});
