import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export interface Config {
  /** LMU 成绩文件夹 */
  resultsDir: string;
  /** 你在游戏里用的名字（可以多个），用来识别哪台车 / 哪几圈是你开的 */
  playerNames: string[];
  /** 数据库文件 */
  dbPath: string;
  /** 网页端口 */
  port: number;
}

const DEFAULTS: Config = {
  // Steam 默认安装位置；装在别的盘就在 config.json 里改
  resultsDir: "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Le Mans Ultimate\\UserData\\Log\\Results",
  playerNames: [],
  dbPath: "data/records.db",
  port: 3970,
};

/** 项目根目录（不管从哪个目录启动都能找到 public / config.json） */
export const ROOT = resolve(import.meta.dirname, "..");

export function loadConfig(): Config {
  const file = process.env.LMU_CONFIG ?? resolve(ROOT, "config.json");
  if (!existsSync(file)) {
    console.warn(`⚠ 没有找到 ${file}，先用默认设置。复制 config.example.json 为 config.json 并填上你的游戏名。`);
  }
  const user = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const config: Config = { ...DEFAULTS, ...user };
  config.dbPath = resolve(ROOT, config.dbPath);
  return config;
}
