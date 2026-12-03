// 导出单个 HTML 文件
//   npm run export                 -> export/LMU-records-日期.html
//   npm run export -- 路径.html     -> 指定输出位置
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { loadConfig, ROOT } from "./config.ts";
import { buildDataset } from "./dataset.ts";
import { openDb } from "./db.ts";
import { buildExportHtml } from "./export.ts";

const config = loadConfig();
const db = openDb(config.dbPath);
const dataset = buildDataset(db, config.playerNames);

const d = new Date();
const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const out = resolve(process.argv[2] ?? resolve(ROOT, "export", `LMU-records-${today}.html`));
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, buildExportHtml(JSON.stringify(dataset)));

const kb = Math.round(statSync(out).size / 1024);
console.log(`已导出 ${dataset.sessions.length} 个 session -> ${out}（${kb} KB）`);
