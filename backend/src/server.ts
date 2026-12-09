import express, { type ErrorRequestHandler } from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import { vcenterRouter } from "./routes/vcenter.js";
import { migrationsRouter } from "./routes/migrations.js";
import { kubevirtRouter } from "./routes/kubevirt.js";

const app = express();
app.use(express.json());

// --- API routes (add new modules here) ---
app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/vcenter", vcenterRouter);
app.use("/api/migrations", migrationsRouter);
app.use("/api/kubevirt", kubevirtRouter);

// --- serve the built frontend in production ---
const here = path.dirname(fileURLToPath(import.meta.url));
const frontendDist = path.resolve(here, "../../frontend/dist");
app.use(express.static(frontendDist));
app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(frontendDist, "index.html")));

// --- errors: return JSON, never leak credentials ---
const onError: ErrorRequestHandler = (err, _req, res, _next) => {
  const status = typeof err?.status === "number" ? err.status : 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: err instanceof Error ? err.message : String(err) });
};
app.use(onError);

app.listen(config.port, () => {
  console.log(`vm-migrator backend on http://0.0.0.0:${config.port} (vCenter: ${config.vcenter.url})`);
  if (process.getuid?.() !== 0) {
    console.warn(`WARNING: not running as root — reading ${config.vmfsMount} (vmfs6-fuse) will fail during migration.`);
  }
});
