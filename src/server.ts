import express from "express";
import { resolve } from "node:path";
import { ROOT } from "./config.ts";
import { buildDataset, datasetVersion } from "./dataset.ts";
import type { DB } from "./db.ts";

export function createServer(db: DB, opts: { playerNames: string[] }) {
  const app = express();
  app.use(express.static(resolve(ROOT, "public")));
  // Chart.js 从本地 node_modules 提供，不依赖 CDN
  app.use("/vendor", express.static(resolve(ROOT, "node_modules/chart.js/dist")));

  app.get("/api/health", (_req, res) => {
    const row = db.prepare("SELECT COUNT(*) AS n FROM sessions").get() as { n: number };
    res.json({ ok: true, sessions: row.n, playerNames: opts.playerNames });
  });

  // 整份数据。浏览器带上已有的版本号，没变化就不重新下载
  app.get("/api/data", (req, res) => {
    const version = datasetVersion(db, opts.playerNames);
    res.setHeader("Cache-Control", "no-store");
    if (req.query.have === version) return void res.json({ unchanged: true, version });
    res.json(buildDataset(db, opts.playerNames));
  });

  return app;
}
