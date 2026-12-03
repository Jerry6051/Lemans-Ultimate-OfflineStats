export type Lang = "zh" | "en";

const messages = {
  zh: {
    configMissing: "⚠ 没有找到 {file}，先用默认设置。复制 config.example.json 为 config.json 并填上你的游戏名。",
    noPlayerNames: "⚠ config.json 里没有填 playerNames，认不出哪台车是你的。",
    importSummary: "新导入 {imported}，更新 {updated}，跳过 {skipped}，失败 {failed}",
    existingSummary: "已有成绩：新导入 {imported}，更新 {updated}，跳过 {skipped}，失败 {failed}",
    watching: "正在监听：{dir}",
    resultsDirMissing: "⚠ 找不到成绩文件夹：{dir}（请检查 config.json 里的 resultsDir）",
    openLocal: "电脑上打开 http://localhost:{port} 查看记录",
    openLan: "同一 Wi-Fi 下的手机打开：http://{address}:{port}",
    offlineHint: "想让手机断网也能打开，请看 README 里的「离线查看」。",
    importUsage: "用法：npm run import -- <成绩 xml 文件或文件夹>",
    exported: "已导出 {count} 个 session -> {path}（{kb} KB）",
    notResultsFile: "不是 rFactor/LMU 成绩文件（找不到 RaceResults）",
    exportTagMissing: "index.html 里找不到 {tag}",
  },
  en: {
    configMissing: "⚠ {file} not found, using defaults. Copy config.example.json to config.json and add your in-game name.",
    noPlayerNames: "⚠ playerNames is empty in config.json, so your car cannot be identified.",
    importSummary: "Imported {imported}, updated {updated}, skipped {skipped}, failed {failed}",
    existingSummary: "Existing results: imported {imported}, updated {updated}, skipped {skipped}, failed {failed}",
    watching: "Watching: {dir}",
    resultsDirMissing: "⚠ Results folder not found: {dir} (check resultsDir in config.json)",
    openLocal: "Open http://localhost:{port} on this computer",
    openLan: "On a phone on the same Wi-Fi: http://{address}:{port}",
    offlineHint: "To open it on your phone without a network, see \"Offline use\" in the README.",
    importUsage: "Usage: npm run import -- <results xml file or folder>",
    exported: "Exported {count} sessions -> {path} ({kb} KB)",
    notResultsFile: "Not an rFactor/LMU results file (RaceResults not found)",
    exportTagMissing: "Could not find {tag} in index.html",
  },
} satisfies Record<Lang, Record<string, string>>;

export type MessageKey = keyof (typeof messages)["en"];

export function detectLanguage(): Lang {
  const env = process.env.LC_ALL || process.env.LC_MESSAGES || process.env.LANG || "";
  const locale = env || Intl.DateTimeFormat().resolvedOptions().locale;
  return locale.toLowerCase().startsWith("zh") ? "zh" : "en";
}

let current: Lang = detectLanguage();

export function setLanguage(pref: string | undefined) {
  current = pref === "zh" || pref === "en" ? pref : detectLanguage();
}

export function getLanguage(): Lang {
  return current;
}

export function t(key: MessageKey, params: Record<string, string | number> = {}): string {
  return messages[current][key].replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? `{${name}}`));
}
