import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { setLanguage, t } from "./i18n.ts";

export interface Config {
  resultsDir: string;
  playerNames: string[];
  dbPath: string;
  port: number;
  language: "auto" | "zh" | "en";
}

const DEFAULTS: Config = {
  resultsDir: "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Le Mans Ultimate\\UserData\\Log\\Results",
  playerNames: [],
  dbPath: "data/records.db",
  port: 3970,
  language: "auto",
};

export const ROOT = resolve(import.meta.dirname, "..");

export function loadConfig(): Config {
  const file = process.env.LMU_CONFIG ?? resolve(ROOT, "config.json");
  const user = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const config: Config = { ...DEFAULTS, ...user };
  setLanguage(config.language);
  if (!existsSync(file)) console.warn(t("configMissing", { file }));
  config.dbPath = resolve(ROOT, config.dbPath);
  return config;
}
