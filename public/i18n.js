"use strict";

const I18N = {
  zh: {
    docTitle: "LMU 比赛记录",
    appTitle: "🏁 LMU 记录",
    navSessions: "比赛",
    navBests: "最快圈",
    switchLanguage: "Switch to English",
    exportedFile: "📄 导出文件 · 生成于 {date}",
    syncing: "同步中…",
    synced: "已同步 · {date}",
    notHttps: "· 不是 HTTPS，断网后打不开这个页面（见 README 的离线说明）",
    offline: "离线 · 显示的是 {date} 同步的数据",
    syncNow: "重新同步",
    noServer: "连不上服务器",
    retry: "重试",
    serverStatus: "服务器返回 {status}",
    saveFailed: "保存到浏览器失败",
    readCacheFailed: "读取浏览器缓存失败",
    swFailed: "Service Worker 注册失败",
    practice: "练习",
    qualify: "排位",
    warmup: "热身",
    race: "正赛",
    gapLap: "+{n} 圈",
    gapLaps: "+{n} 圈",
    dnf: "退赛",
    dq: "取消资格",
    evTrackLimits: "压线",
    evIncident: "碰撞",
    evDamage: "损坏",
    evPenalty: "处罚",
    online: "联机",
    single: "单机",
    emptyNoServerTitle: "连不上电脑上的服务器",
    emptyNoServerBody: "这个设备上也还没有同步过的数据。确认电脑上运行着 <code>npm start</code>，并且能连到那台电脑。",
    emptyNoResults: "还没有成绩。去游戏里跑一场，电脑上的服务器会自动导入。",
    noPlayerNames: "电脑上的 <code>config.json</code> 还没填 <code>playerNames</code>，所以认不出哪台车是你的。",
    statSessions: "参加的 session",
    statLaps: "跑完的圈",
    statKm: "总里程",
    statInvalid: "无效圈",
    statTrackLimits: "压线判罚",
    statIncidents: "碰撞",
    allSessions: "全部比赛（{n}）",
    back: "← 返回",
    sessionNotFound: "找不到这场比赛。",
    gameVersion: "游戏版本 {v}",
    startedFrom: "起跑 P{grid} · ",
    classPos: "组别 P{pos}",
    myBestLap: "我的最快有效圈",
    myLapsDone: "我跑完的圈",
    carNumber: "车号 #{n}",
    lapChartTitle: "每圈用时（红点 = 无效圈）",
    posChartTitle: "名次变化",
    myLapsTitle: "我的圈速",
    colLap: "圈",
    colTime: "用时",
    colTop: "极速",
    colTyre: "胎",
    colPos: "名次",
    colGrid: "起跑",
    colDriver: "车手",
    colLaps: "圈数",
    colGap: "差距",
    colBest: "最快圈",
    colPits: "进站",
    tagInvalid: "无效",
    tagIncomplete: "未完成",
    tagPit: "进站",
    noMyCar: "这场里没有找到你的车。检查电脑上 config.json 的 playerNames。",
    resultsTitle: "成绩表（{n} 台车）",
    eventsTitle: "判罚和事故",
    showAllEvents: "显示所有人的（共 {n} 条）",
    lapN: "第 {n} 圈",
    noEventsMine: "没有和你有关的记录 👍",
    gridLabel: "发车",
    bestsHint: "按「赛道 + 车型」统计，只算有效圈。点一行看进步曲线。",
    bestsMeta: "{laps} 个有效圈 · {n} 次",
    noValidLaps: "还没有有效圈。跑一圈不压线的就有了 😄",
    backToBests: "← 最快圈",
    bestLap: "最快圈",
    improvement: "比第一次快了",
    progressChartTitle: "每次的最快圈 / 平均圈速",
    progressNeedMore: "在这条赛道用这台车再跑一次，就能画出进步曲线。",
    sessionsCount: "{n} 次 session",
    legendBest: "最快圈",
    legendAvg: "平均",
    errorPrefix: "出错了：{msg}",
  },
  en: {
    docTitle: "LMU Offline Stats",
    appTitle: "🏁 LMU Stats",
    navSessions: "Sessions",
    navBests: "Best laps",
    switchLanguage: "切换到中文",
    exportedFile: "📄 Exported file · generated {date}",
    syncing: "Syncing…",
    synced: "Synced · {date}",
    notHttps: "· Not HTTPS, so this page won't open without a network (see Offline use in the README)",
    offline: "Offline · showing data synced {date}",
    syncNow: "Sync now",
    noServer: "Can't reach the server",
    retry: "Retry",
    serverStatus: "Server returned {status}",
    saveFailed: "Failed to save to the browser",
    readCacheFailed: "Failed to read the browser cache",
    swFailed: "Service Worker registration failed",
    practice: "Practice",
    qualify: "Qualifying",
    warmup: "Warm-up",
    race: "Race",
    gapLap: "+{n} lap",
    gapLaps: "+{n} laps",
    dnf: "DNF",
    dq: "DQ",
    evTrackLimits: "Track limits",
    evIncident: "Contact",
    evDamage: "Damage",
    evPenalty: "Penalty",
    online: "Online",
    single: "Single player",
    emptyNoServerTitle: "Can't reach the server on your PC",
    emptyNoServerBody: "This device has no synced data yet either. Make sure <code>npm start</code> is running on the PC and that this device can reach it.",
    emptyNoResults: "No results yet. Drive a session in the game and the server on your PC will import it automatically.",
    noPlayerNames: "<code>playerNames</code> is empty in <code>config.json</code> on your PC, so your car can't be identified.",
    statSessions: "Sessions",
    statLaps: "Laps completed",
    statKm: "Distance",
    statInvalid: "Invalid laps",
    statTrackLimits: "Track limit penalties",
    statIncidents: "Contacts",
    allSessions: "All sessions ({n})",
    back: "← Back",
    sessionNotFound: "Session not found.",
    gameVersion: "Game version {v}",
    startedFrom: "Started P{grid} · ",
    classPos: "Class P{pos}",
    myBestLap: "My best valid lap",
    myLapsDone: "Laps completed",
    carNumber: "Car #{n}",
    lapChartTitle: "Lap times (red = invalid)",
    posChartTitle: "Position by lap",
    myLapsTitle: "My laps",
    colLap: "Lap",
    colTime: "Time",
    colTop: "Top speed",
    colTyre: "Tyre",
    colPos: "Pos",
    colGrid: "Grid",
    colDriver: "Driver",
    colLaps: "Laps",
    colGap: "Gap",
    colBest: "Best",
    colPits: "Pits",
    tagInvalid: "Invalid",
    tagIncomplete: "Incomplete",
    tagPit: "Pit",
    noMyCar: "Your car isn't in this session. Check playerNames in config.json on your PC.",
    resultsTitle: "Results ({n} cars)",
    eventsTitle: "Penalties & incidents",
    showAllEvents: "Show everyone ({n})",
    lapN: "Lap {n}",
    noEventsMine: "Nothing involving you 👍",
    gridLabel: "Start",
    bestsHint: "Grouped by track + car, valid laps only. Tap a row for the progress chart.",
    bestsMeta: "{laps} valid laps · {n} sessions",
    noValidLaps: "No valid laps yet. Stay inside the track limits for one lap 😄",
    backToBests: "← Best laps",
    bestLap: "Best lap",
    improvement: "Faster than first time",
    progressChartTitle: "Best / average lap per session",
    progressNeedMore: "Drive this track with this car once more to see a progress chart.",
    sessionsCount: "{n} sessions",
    legendBest: "Best",
    legendAvg: "Average",
    errorPrefix: "Something went wrong: {msg}",
  },
};

const LANG_KEY = "lmu-lang";

function detectLang() {
  const langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""];
  return String(langs[0]).toLowerCase().startsWith("zh") ? "zh" : "en";
}

let LANG = (() => {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === "zh" || saved === "en") return saved;
  } catch (e) {}
  return detectLang();
})();

function t(key, params = {}) {
  const text = I18N[LANG][key] ?? I18N.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name) => (params[name] ?? `{${name}}`));
}

function setLang(lang) {
  LANG = lang;
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch (e) {}
  applyStaticText();
}

function applyStaticText() {
  document.documentElement.lang = LANG === "zh" ? "zh-CN" : "en";
  document.title = t("docTitle");
  document.getElementById("appTitle").textContent = t("appTitle");
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  const toggle = document.getElementById("langToggle");
  toggle.textContent = LANG === "zh" ? "EN" : "中文";
  toggle.title = t("switchLanguage");
  toggle.setAttribute("aria-label", t("switchLanguage"));
}
