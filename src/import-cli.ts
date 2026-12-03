// 手动导入：npm run import -- <文件或文件夹>
import { loadConfig } from "./config.ts";
import { openDb } from "./db.ts";
import { importPath } from "./importer.ts";

const target = process.argv[2];
if (!target) {
  console.error("用法：npm run import -- <成绩 xml 文件或文件夹>");
  process.exit(1);
}
const config = loadConfig();
const db = openDb(config.dbPath);
const c = importPath(db, target, config.playerNames);
console.log(`新导入 ${c.imported}，更新 ${c.updated}，跳过 ${c.skipped}，失败 ${c.failed}`);
