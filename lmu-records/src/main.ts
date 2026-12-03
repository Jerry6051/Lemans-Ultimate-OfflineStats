import { watch } from "chokidar";
import { existsSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { basename } from "node:path";
import { loadConfig } from "./config.ts";
import { openDb } from "./db.ts";
import { importFile, importPath } from "./importer.ts";
import { createServer } from "./server.ts";

const config = loadConfig();
const db = openDb(config.dbPath);

if (config.playerNames.length === 0) {
  console.warn("⚠ config.json 里没有填 playerNames，app 认不出哪台车是你的。");
}

if (existsSync(config.resultsDir)) {
  const c = importPath(db, config.resultsDir, config.playerNames);
  console.log(`已有成绩：新导入 ${c.imported}，更新 ${c.updated}，跳过 ${c.skipped}，失败 ${c.failed}`);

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
  console.log(`正在监听：${config.resultsDir}`);
} else {
  console.warn(`⚠ 找不到成绩文件夹：${config.resultsDir}（请检查 config.json 里的 resultsDir）`);
}

createServer(db, { playerNames: config.playerNames }).listen(config.port, "0.0.0.0", () => {
  console.log(`电脑上打开 http://localhost:${config.port} 查看记录`);
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list ?? []) {
      if (a.family === "IPv4" && !a.internal) console.log(`同一 Wi-Fi 下的手机打开：http://${a.address}:${config.port}`);
    }
  }
  console.log("想让手机断网也能打开，请看 README 里的「离线查看」。");
});
