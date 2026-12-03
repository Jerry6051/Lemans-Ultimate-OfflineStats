"use strict";

const $app = document.getElementById("app");
const $status = document.getElementById("status");
let DATA = null;
let SOURCE = { mode: "loading" };
let charts = [];

const store = {
  db: null,
  open() {
    if (this.db) return this.db;
    this.db = new Promise((resolve, reject) => {
      const req = indexedDB.open("lmu-records", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("kv");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return this.db;
  },
  async get(key) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const r = db.transaction("kv").objectStore("kv").get(key);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  },
  async set(key, value) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("kv", "readwrite");
      tx.objectStore("kv").put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },
};

async function fetchJson(url, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) throw new Error(t("serverStatus", { status: res.status }));
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function sync() {
  SOURCE = { ...SOURCE, syncing: true };
  renderStatus();
  try {
    const url = "api/data" + (DATA ? "?have=" + encodeURIComponent(DATA.version) : "");
    const res = await fetchJson(url, 5000);
    const changed = !res.unchanged;
    if (changed) DATA = res;
    const syncedAt = Math.floor(Date.now() / 1000);
    SOURCE = { mode: "online", syncedAt, cachedAt: syncedAt };
    try {
      await store.set("dataset", { data: DATA, syncedAt });
    } catch (e) {
      console.warn(t("saveFailed"), e);
    }
    return changed;
  } catch (e) {
    const cached = SOURCE.cachedAt;
    SOURCE = DATA ? { mode: "offline", syncedAt: cached, cachedAt: cached } : { mode: "none", error: e.message };
    return false;
  } finally {
    renderStatus();
  }
}

async function start() {
  if (window.__LMU_DATA__) {
    DATA = window.__LMU_DATA__;
    SOURCE = { mode: "embedded" };
    renderStatus();
    route();
    return;
  }
  try {
    const cached = await store.get("dataset");
    if (cached) {
      DATA = cached.data;
      SOURCE = { mode: "offline", syncedAt: cached.syncedAt, cachedAt: cached.syncedAt };
      route();
    }
  } catch (e) {
    console.warn(t("readCacheFailed"), e);
  }
  const changed = await sync();
  if (changed || !DATA || SOURCE.mode === "none") route();
  registerServiceWorker();
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register("sw.js").catch((e) => console.warn(t("swFailed"), e));
  }
}

function renderStatus() {
  const s = SOURCE;
  let html = "";
  if (s.mode === "embedded") {
    html = `<span>${t("exportedFile", { date: fmtDate(DATA.generatedAt) })}</span>`;
  } else if (s.syncing && s.mode !== "online") {
    html = `<span>${t("syncing")}</span>`;
  } else if (s.mode === "online") {
    html = `<span class="dot" style="background:var(--good)"></span><span>${t("synced", { date: fmtDate(s.syncedAt) })}</span>`;
    if (!window.isSecureContext) html += `<span class="hint">${t("notHttps")}</span>`;
  } else if (s.mode === "offline") {
    html = `<span class="dot" style="background:var(--warn)"></span><span>${t("offline", { date: fmtDate(s.syncedAt) })}</span><button onclick="resync()">${t("syncNow")}</button>`;
  } else if (s.mode === "none") {
    html = `<span class="dot" style="background:var(--bad)"></span><span>${t("noServer")}</span><button onclick="resync()">${t("retry")}</button>`;
  }
  $status.innerHTML = html;
}

let syncing = false;
window.resync = async () => {
  if (syncing || window.__LMU_DATA__) return;
  syncing = true;
  try {
    if (await sync()) route({ keepScroll: true });
  } finally {
    syncing = false;
  }
};
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && resync());
window.addEventListener("online", () => resync());
setInterval(() => document.visibilityState === "visible" && resync(), 30000);

const SESSION_KEYS = { Practice: "practice", Qualify: "qualify", Warmup: "warmup", Race: "race" };
function sessionTag(type) {
  const base = type.replace(/\d+$/, ""), n = type.match(/\d+$/)?.[0] ?? "";
  const cls = base === "Race" ? "race" : base === "Qualify" ? "qual" : "";
  const name = SESSION_KEYS[base] ? t(SESSION_KEYS[base]) : esc(base);
  return `<span class="tag ${cls}">${name}${n && n !== "1" ? " " + n : ""}</span>`;
}
function fmtTime(s) {
  if (s == null || !isFinite(s)) return "—";
  const m = Math.floor(s / 60), r = s - m * 60;
  return m > 0 ? `${m}:${r.toFixed(3).padStart(6, "0")}` : r.toFixed(3);
}
function fmtDate(unix) {
  if (!unix) return "—";
  const d = new Date(unix * 1000), p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function posChange(grid, pos) {
  if (grid == null || pos == null || grid === pos) return "";
  const d = grid - pos;
  return ` <span class="${d > 0 ? "up" : "down"}">${d > 0 ? "↑" : "↓"}${Math.abs(d)}</span>`;
}
function gapText(e, leader) {
  if (!leader) return "";
  if (e === leader) return "—";
  if (e.status === "DNF" || e.status === "DQ") return "";
  if (e.laps < leader.laps) {
    const n = leader.laps - e.laps;
    return t(n === 1 ? "gapLap" : "gapLaps", { n });
  }
  if (e.finishTime != null && leader.finishTime != null) return "+" + fmtTime(e.finishTime - leader.finishTime);
  return "";
}
function finishText(e) {
  const map = { "Finished Normally": "", DNF: t("dnf"), DQ: t("dq"), None: "" };
  return esc(map[e.status] ?? e.status ?? "") + (e.dnfReason && e.dnfReason !== "DNF" ? " · " + esc(e.dnfReason) : "");
}
const EVENT_KEYS = { TrackLimits: "evTrackLimits", Incident: "evIncident", Damage: "evDamage", Penalty: "evPenalty" };
const eventName = (type) => (EVENT_KEYS[type] ? t(EVENT_KEYS[type]) : esc(type));
const settingText = (s) => (s === "Multiplayer" ? t("online") : t("single"));

const meOf = (s) => s.entries.find((e) => e.me);
const myLaps = (s) => (meOf(s)?.lapList ?? []).filter((l) => l.me);
const sessionById = (id) => DATA.sessions.find((s) => s.id === id);
const involvesMe = (s, ev) => ev.me || (meOf(s)?.drivers ?? []).some((n) => ev.text.includes(n));

function myBest(s) {
  const times = myLaps(s).filter((l) => l.valid).map((l) => l.time);
  return times.length ? Math.min(...times) : null;
}

function computeStats() {
  const st = { sessions: 0, laps: 0, invalid: 0, km: 0, trackLimits: 0, incidents: 0 };
  for (const s of DATA.sessions) {
    if (!meOf(s)) continue;
    st.sessions++;
    for (const l of myLaps(s)) {
      if (l.raw == null) continue;
      st.laps++;
      if (!l.valid) st.invalid++;
      st.km += (s.trackLength ?? 0) / 1000;
    }
    for (const ev of s.events) {
      if (!ev.me) continue;
      if (ev.type === "TrackLimits") st.trackLimits++;
      if (ev.type === "Incident") st.incidents++;
    }
  }
  return st;
}

function computeBests() {
  const map = new Map();
  for (const s of DATA.sessions) {
    const me = meOf(s);
    if (!me) continue;
    for (const l of myLaps(s)) {
      if (!l.valid) continue;
      const key = s.track + "\u0000" + me.car;
      let b = map.get(key);
      if (!b) map.set(key, (b = { track: s.track, car: me.car, carClass: me.carClass, best: null, validLaps: 0, sessions: new Set() }));
      b.validLaps++;
      b.sessions.add(s.id);
      if (b.best == null || l.time < b.best) Object.assign(b, { best: l.time, s1: l.s1, s2: l.s2, s3: l.s3, startedAt: s.startedAt, sessionId: s.id });
    }
  }
  return [...map.values()].sort((a, b) => (a.track ?? "").localeCompare(b.track ?? "") || a.best - b.best);
}

function computeProgress(track, car) {
  return DATA.sessions
    .filter((s) => s.track === track && meOf(s)?.car === car)
    .map((s) => {
      const times = myLaps(s).filter((l) => l.valid).map((l) => l.time);
      return times.length ? { s, best: Math.min(...times), avg: times.reduce((a, b) => a + b, 0) / times.length } : null;
    })
    .filter(Boolean)
    .sort((a, b) => (a.s.startedAt ?? 0) - (b.s.startedAt ?? 0));
}

function siblingsOf(s) {
  if (s.eventStartedAt == null) return [];
  return DATA.sessions
    .filter((x) => x.eventStartedAt === s.eventStartedAt && x.track === s.track)
    .sort((a, b) => (a.startedAt ?? 0) - (b.startedAt ?? 0));
}

const axisStyle = { ticks: { color: "#8b919e", maxRotation: 0, autoSkipPadding: 8 }, grid: { color: "#262a33" } };
function positionTicks(maxPos) {
  const step = maxPos <= 10 ? 1 : maxPos <= 30 ? 5 : maxPos <= 60 ? 10 : 20;
  const ticks = [1];
  for (let v = step; v < maxPos; v += step) if (v > 1) ticks.push(v);
  ticks.push(maxPos);
  return ticks;
}
function lineChart(canvasId, config) {
  if (typeof Chart === "undefined") return;
  const el = document.getElementById(canvasId);
  if (!el) return;
  charts.push(new Chart(el, { type: "line", ...config, options: { maintainAspectRatio: false, ...config.options } }));
}

function emptyState() {
  if (SOURCE.mode === "none") {
    return `<div class="card warn"><b>${t("emptyNoServerTitle")}</b><p class="dim">${t("emptyNoServerBody")}</p></div>`;
  }
  return `<div class="card">${t("emptyNoResults")}</div>`;
}

function home() {
  if (!DATA) return void ($app.innerHTML = emptyState());
  const st = computeStats();
  const noMe = DATA.playerNames.length === 0
    ? `<div class="card warn">${t("noPlayerNames")}</div>` : "";
  $app.innerHTML = `${noMe}
    <div class="stats">
      <div class="stat"><b>${st.sessions}</b><span>${t("statSessions")}</span></div>
      <div class="stat"><b>${st.laps}</b><span>${t("statLaps")}</span></div>
      <div class="stat"><b>${st.km.toFixed(1)} km</b><span>${t("statKm")}</span></div>
      <div class="stat"><b>${st.invalid}</b><span>${t("statInvalid")}</span></div>
      <div class="stat"><b>${st.trackLimits}</b><span>${t("statTrackLimits")}</span></div>
      <div class="stat"><b>${st.incidents}</b><span>${t("statIncidents")}</span></div>
    </div>
    <h2 class="sub" style="margin:0 0 8px">${t("allSessions", { n: DATA.sessions.length })}</h2>
    ${DATA.sessions.length ? "" : emptyState()}
    <div class="list">${DATA.sessions.map((s) => {
      const me = meOf(s);
      return `<a class="row" href="#/session/${s.id}">
        <div class="main">
          <div class="line1">${sessionTag(s.type)}<span class="track">${esc(s.track)}</span></div>
          <div class="sub ellipsis">${fmtDate(s.startedAt)} · ${settingText(s.setting)}${me ? " · " + esc(me.car) + " #" + esc(me.number) : ""}</div>
        </div>
        <div class="right">
          <div><span class="pos">${me?.pos != null ? "P" + me.pos : "—"}</span><span class="sub">/${s.entries.length}</span>${posChange(me?.grid, me?.pos)}</div>
          <div class="num sub">${fmtTime(myBest(s))}</div>
        </div></a>`;
    }).join("")}</div>`;
}

function sessionView(id) {
  const s = DATA && sessionById(id);
  if (!s) return void ($app.innerHTML = `<a class="back" href="#/">${t("back")}</a><div class="card">${t("sessionNotFound")}</div>`);
  const me = meOf(s);
  const laps = me?.lapList ?? [];
  const mine = laps.filter((l) => l.me);
  const done = mine.filter((l) => l.raw != null);
  const best = myBest(s);
  const isRace = s.entries.some((e) => e.grid != null);
  const leader = s.entries.find((e) => e.pos === 1);
  const sibs = siblingsOf(s);
  const lapTag = (l) => (l.valid ? "" : l.raw != null ? `<span class="tag bad">${t("tagInvalid")}</span>` : `<span class="tag">${t("tagIncomplete")}</span>`);

  $app.innerHTML = `<a class="back" href="#/">${t("back")}</a>
    <h1 class="title">${esc(s.track)} ${sessionTag(s.type)}</h1>
    <div class="sub">${fmtDate(s.startedAt)} · ${settingText(s.setting)}${s.server ? " · " + esc(s.server) : ""} · ${t("gameVersion", { v: esc(s.gameVersion) })}</div>
    ${sibs.length > 1 ? `<div class="siblings">${sibs.map((x) => {
      const p = meOf(x)?.pos;
      return x.id === s.id ? `<b>${sessionTag(x.type)} P${p ?? "—"}</b>` : `<a href="#/session/${x.id}">${sessionTag(x.type)} <span class="dim">P${p ?? "—"}</span></a>`;
    }).join('<span class="dim">→</span>')}</div>` : ""}
    <div style="height:12px"></div>
    ${me ? `<div class="stats">
      <div class="stat"><b>P${me.pos ?? "—"}${posChange(me.grid, me.pos)}</b><span>${me.grid != null ? t("startedFrom", { grid: me.grid }) : ""}${t("classPos", { pos: me.classPos ?? "—" })}</span></div>
      <div class="stat"><b class="${best != null ? "best" : ""}">${fmtTime(best)}</b><span>${t("myBestLap")}</span></div>
      <div class="stat"><b>${done.length}</b><span>${t("myLapsDone")}</span></div>
      <div class="stat"><b style="font-size:15px">${esc(me.car)}</b><span>${t("carNumber", { n: esc(me.number) })} · ${esc(me.team)}</span></div>
    </div>
    ${done.length >= 2 ? `<div class="card"><h2>${t("lapChartTitle")}</h2><div class="chart"><canvas id="lapChart"></canvas></div></div>` : ""}
    ${isRace && laps.length ? `<div class="card"><h2>${t("posChartTitle")}</h2><div class="chart small"><canvas id="posChart"></canvas></div></div>` : ""}
    <div class="card"><h2>${t("myLapsTitle")}</h2><table><thead><tr><th>${t("colLap")}</th><th>${t("colTime")}</th><th>S1</th><th>S2</th><th>S3</th><th class="hide-sm">${t("colTop")}</th><th class="hide-sm">${t("colTyre")}</th><th class="hide-sm">${t("colPos")}</th><th></th></tr></thead><tbody>
      ${laps.map((l) => `<tr${l.me ? "" : ' class="dim"'}>
        <td class="num">${l.num}</td>
        <td class="num ${l.valid ? (l.time === best ? "best" : "") : l.raw != null ? "invalid" : "dim"}">${fmtTime(l.raw)}</td>
        <td class="num">${fmtTime(l.s1)}</td><td class="num">${fmtTime(l.s2)}</td><td class="num">${fmtTime(l.s3)}</td>
        <td class="num hide-sm">${l.top ? l.top.toFixed(1) : "—"}</td>
        <td class="hide-sm">${esc(l.tyre ?? "")}</td>
        <td class="num hide-sm">${l.pos ?? ""}</td>
        <td>${lapTag(l)}${l.pit ? ` <span class="tag">${t("tagPit")}</span>` : ""}${l.me ? "" : ` <span class="sub">${esc(l.driver)}</span>`}</td></tr>`).join("")}
    </tbody></table></div>` : `<div class="card warn">${t("noMyCar")}</div>`}
    <div class="card"><h2>${t("resultsTitle", { n: s.entries.length })}</h2><table><thead><tr>
      <th>${t("colPos")}</th>${isRace ? `<th class="hide-sm">${t("colGrid")}</th>` : ""}<th>${t("colDriver")}</th><th class="hide-sm">${t("colLaps")}</th>${isRace ? `<th>${t("colGap")}</th>` : ""}<th>${t("colBest")}</th><th class="hide-sm">${t("colPits")}</th><th class="hide-sm"></th></tr></thead><tbody>
      ${s.entries.map((e) => `<tr${e.me ? ' class="me"' : ""}>
        <td class="num">${e.pos ?? "—"}${isRace ? posChange(e.grid, e.pos) : ""}</td>
        ${isRace ? `<td class="num dim hide-sm">${e.grid ?? ""}</td>` : ""}
        <td><div class="ellipsis" style="max-width:220px">${esc(e.drivers.join(" / "))}</div><div class="sub ellipsis" style="max-width:220px">${esc(e.car)} #${esc(e.number)}</div></td>
        <td class="num hide-sm">${e.laps}</td>
        ${isRace ? `<td class="num">${gapText(e, leader) || `<span class="dim">${finishText(e)}</span>`}</td>` : ""}
        <td class="num">${fmtTime(e.best)}</td>
        <td class="num hide-sm">${e.pitstops || ""}</td>
        <td class="dim hide-sm">${finishText(e)}</td></tr>`).join("")}
    </tbody></table></div>
    <div class="card"><h2>${t("eventsTitle")}</h2>
      <label class="toggle"><input type="checkbox" id="allEvents"> ${t("showAllEvents", { n: s.events.length })}</label>
      <div id="eventList"></div></div>`;

  const renderEvents = (all) => {
    const list = all ? s.events : s.events.filter((ev) => involvesMe(s, ev));
    document.getElementById("eventList").innerHTML = list.length ? `<table><tbody>${list.map((ev) => `
      <tr${involvesMe(s, ev) ? ' class="me"' : ""}>
        <td class="num dim hide-sm">${ev.et != null ? fmtTime(ev.et) : ""}</td>
        <td><span class="tag">${eventName(ev.type)}</span></td>
        <td>${esc(ev.driver)}${ev.lap != null ? ` <span class="sub">${t("lapN", { n: ev.lap + 1 })}</span>` : ""}<div class="sub" style="white-space:normal">${esc(ev.text)}</div></td></tr>`).join("")}
      </tbody></table>` : `<span class="dim">${t("noEventsMine")}</span>`;
  };
  renderEvents(false);
  document.getElementById("allEvents").onchange = (e) => renderEvents(e.target.checked);

  if (done.length >= 2) {
    lineChart("lapChart", {
      data: { labels: done.map((l) => "L" + l.num), datasets: [{
        data: done.map((l) => l.raw), borderColor: "#3b82f6", tension: 0, pointRadius: 4,
        pointBackgroundColor: done.map((l) => (!l.valid ? "#ef4444" : l.time === best ? "#a855f7" : "#3b82f6")) }] },
      options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => fmtTime(c.raw) } } },
        scales: { y: { ...axisStyle, ticks: { ...axisStyle.ticks, callback: (v) => fmtTime(v) } }, x: { ...axisStyle, grid: { display: false } } } },
    });
  }
  if (isRace && laps.length) {
    const maxPos = Math.max(s.entries.length, me.grid ?? 1, ...laps.map((l) => l.pos ?? 1));
    lineChart("posChart", {
      data: { labels: [t("gridLabel"), ...laps.map((l) => "L" + l.num)], datasets: [{
        data: [me.grid, ...laps.map((l) => l.pos)], borderColor: "#22c55e", stepped: true, pointRadius: 3 }] },
      options: { layout: { padding: { top: 6, bottom: 2 } }, clip: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => "P" + c.raw } } },
        scales: { y: { ...axisStyle, reverse: true, min: 1, max: maxPos,
                       afterBuildTicks: (axis) => { axis.ticks = positionTicks(maxPos).map((value) => ({ value })); },
                       ticks: { ...axisStyle.ticks, autoSkip: false, callback: (v) => "P" + v } },
                  x: { ...axisStyle, grid: { display: false } } } },
    });
  }
}

function bestsView() {
  if (!DATA) return void ($app.innerHTML = emptyState());
  const rows = computeBests();
  $app.innerHTML = `<p class="sub" style="margin-top:0">${t("bestsHint")}</p>
    ${rows.length ? `<div class="list">${rows.map((b) => `
      <a class="row" href="#/progress/${encodeURIComponent(b.track)}/${encodeURIComponent(b.car)}">
        <div class="main">
          <div class="track">${esc(b.track)}</div>
          <div class="sub ellipsis">${esc(b.car)}</div>
          <div class="sub num">${fmtTime(b.s1)} · ${fmtTime(b.s2)} · ${fmtTime(b.s3)}</div>
        </div>
        <div class="right">
          <div class="best num" style="font-size:19px">${fmtTime(b.best)}</div>
          <div class="sub">${fmtDate(b.startedAt).slice(0, 10)}</div>
          <div class="sub">${t("bestsMeta", { laps: b.validLaps, n: b.sessions.size })}</div>
        </div></a>`).join("")}</div>`
      : `<div class="card">${t("noValidLaps")}</div>`}`;
}

function progressView(track, car) {
  if (!DATA) return void ($app.innerHTML = emptyState());
  const pts = computeProgress(track, car);
  const best = pts.length ? Math.min(...pts.map((p) => p.best)) : null;
  const gain = pts.length >= 2 ? pts[0].best - best : null;
  $app.innerHTML = `<a class="back" href="#/bests">${t("backToBests")}</a>
    <h1 class="title">${esc(track)}</h1><div class="sub">${esc(car)}</div>
    <div class="stats" style="margin-top:12px">
      <div class="stat"><b class="best">${fmtTime(best)}</b><span>${t("bestLap")}</span></div>
      ${gain != null ? `<div class="stat"><b style="color:${gain > 0 ? "var(--good)" : "inherit"}">−${gain.toFixed(3)}s</b><span>${t("improvement")}</span></div>` : ""}
    </div>
    ${pts.length >= 2 ? `<div class="card"><h2>${t("progressChartTitle")}</h2><div class="chart"><canvas id="progChart"></canvas></div></div>`
      : `<div class="card dim">${t("progressNeedMore")}</div>`}
    <div class="card"><h2>${t("sessionsCount", { n: pts.length })}</h2><div class="list">${[...pts].reverse().map((p) => `
      <a class="row" href="#/session/${p.s.id}">${sessionTag(p.s.type)}<span class="main sub">${fmtDate(p.s.startedAt)}</span>
        <span class="num ${p.best === best ? "best" : ""}">${fmtTime(p.best)}</span></a>`).join("")}</div></div>`;
  if (pts.length >= 2) {
    lineChart("progChart", {
      data: { labels: pts.map((p) => fmtDate(p.s.startedAt).slice(5, 16)), datasets: [
        { label: t("legendBest"), data: pts.map((p) => p.best), borderColor: "#a855f7" },
        { label: t("legendAvg"), data: pts.map((p) => p.avg), borderColor: "#8b919e", borderDash: [4, 4] }] },
      options: { plugins: { tooltip: { callbacks: { label: (c) => c.dataset.label + " " + fmtTime(c.raw) } }, legend: { labels: { color: "#8b919e" } } },
        scales: { y: { ...axisStyle, ticks: { ...axisStyle.ticks, callback: (v) => fmtTime(v) } }, x: { ...axisStyle, grid: { display: false } } } },
    });
  }
}

function route(opts = {}) {
  const y = window.scrollY;
  charts.forEach((c) => c.destroy());
  charts = [];
  const h = location.hash || "#/";
  document.querySelectorAll("[data-nav]").forEach((a) =>
    a.classList.toggle("active", (a.dataset.nav === "bests") === /^#\/(bests|progress)/.test(h)));
  try {
    let m;
    if ((m = h.match(/^#\/session\/(\d+)/))) sessionView(Number(m[1]));
    else if ((m = h.match(/^#\/progress\/([^/]*)\/(.*)$/))) progressView(decodeURIComponent(m[1]), decodeURIComponent(m[2]));
    else if (h.startsWith("#/bests")) bestsView();
    else home();
  } catch (e) {
    console.error(e);
    $app.innerHTML = `<div class="card warn">${t("errorPrefix", { msg: esc(e.message) })}</div>`;
  }
  window.scrollTo(0, opts.keepScroll ? y : 0);
}

document.getElementById("langToggle").addEventListener("click", () => {
  setLang(LANG === "zh" ? "en" : "zh");
  renderStatus();
  route({ keepScroll: true });
});
window.addEventListener("hashchange", () => route());
applyStaticText();
start();
