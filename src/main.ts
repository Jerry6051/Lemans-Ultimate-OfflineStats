import { watch } from "chokidar";
import { existsSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { basename } from "node:path";
import { loadConfig } from "./config.ts";
import { openDb } from "./db.ts";
import { t } from "./i18n.ts";
import { importFile, importPath } from "./importer.ts";
import { createServer } from "./server.ts";

const config = loadConfig();
const db = openDb(config.dbPath);

if (config.playerNames.length === 0) {
  console.warn(t("noPlayerNames"));
}

if (existsSync(config.resultsDir)) {
  const c = importPath(db, config.resultsDir, config.playerNames);
  console.log(t("existingSummary", c));

  watch(config.resultsDir, {
    ignoreInitial: true,
    depth: 0,
    awaitWriteFinish: { stabilityThreshold: 2000, pollInterval: 500 },
  }).on("all", (event, path) => {
    if ((event !== "add" && event !== "change") || !path.toLowerCase().endsWith(".xml")) return;
    try {
      const r = importFile(db, path, config.playerNames);
      if (r !== "skipped") console.log(`[${r}] ${basename(path)}`);
    } catch (err) {
      console.error(`[failed] ${basename(path)}: ${(err as Error).message}`);
    }
  });
  console.log(t("watching", { dir: config.resultsDir }));
} else {
  console.warn(t("resultsDirMissing", { dir: config.resultsDir }));
}

createServer(db, { playerNames: config.playerNames }).listen(config.port, "0.0.0.0", () => {
  console.log(t("openLocal", { port: config.port }));
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list ?? []) {
      if (a.family === "IPv4" && !a.internal) console.log(t("openLan", { address: a.address, port: config.port }));
    }
  }
  console.log(t("offlineHint"));
});
