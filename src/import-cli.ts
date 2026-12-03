import { loadConfig } from "./config.ts";
import { openDb } from "./db.ts";
import { t } from "./i18n.ts";
import { importPath } from "./importer.ts";

const config = loadConfig();
const target = process.argv[2];
if (!target) {
  console.error(t("importUsage"));
  process.exit(1);
}
const db = openDb(config.dbPath);
const c = importPath(db, target, config.playerNames);
console.log(t("importSummary", c));
