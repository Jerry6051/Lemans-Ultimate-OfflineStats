// 解析 LMU / rFactor 2 生成的比赛成绩 XML（UserData\Log\Results\*.xml）
import { XMLParser } from "fast-xml-parser";

export interface ParsedLap {
  num: number;
  position: number | null;
  startEt: number | null;     // 这一圈开始时的比赛时钟（秒）
  lapTime: number | null;     // 官方圈速；无效圈（压线、出站圈等）为 null
  rawTime: number | null;     // 实际用时：有效圈=官方圈速，无效圈从 Score 流重建（回车库的圈为 null）
  s1: number | null;
  s2: number | null;
  s3: number | null;
  topSpeed: number | null;
  fuel: number | null;        // 剩余油量比例（文件里有才有）
  frontCompound: string | null;
  rearCompound: string | null;
  pit: boolean;
  driverName: string;         // 这一圈是谁在开（考虑换手）
}

export interface ParsedEntry {
  name: string;
  carType: string | null;
  carClass: string | null;
  carNumber: string | null;
  teamName: string | null;
  vehName: string | null;
  position: number | null;
  classPosition: number | null;
  gridPos: number | null;       // 正赛才有
  classGridPos: number | null;
  laps: number;
  pitstops: number;
  bestLap: number | null;
  finishStatus: string | null;
  finishTime: number | null;
  dnfReason: string | null;
  aids: string[];
  drivers: string[];          // 所有开过这台车的人
  lapList: ParsedLap[];
}

export interface ParsedEvent {
  type: string;               // TrackLimits / Incident / Penalty / Damage
  driver: string | null;
  lap: number | null;
  et: number | null;
  points: number | null;
  text: string;
}

export interface ParsedSession {
  sessionType: string;        // Practice1 / Qualify / Warmup / Race ...
  startedAt: number | null;   // unix 秒
  eventStartedAt: number | null; // 整个活动（练习/排位/正赛同一个房间）的开始时间，用来把它们归到一起
  timeString: string | null;
  setting: string | null;     // Multiplayer / Offline
  serverName: string | null;
  trackVenue: string | null;
  trackCourse: string | null;
  trackLength: number | null;
  gameVersion: string | null;
  raceLaps: number | null;
  raceTimeMinutes: number | null;
  mostLapsCompleted: number | null;
  entries: ParsedEntry[];
  events: ParsedEvent[];
}

const ARRAY_TAGS = new Set([
  "Driver", "Lap", "Swap", "ControlAndAids",
  "TrackLimits", "Incident", "Penalty", "Score", "Sector", "Chat",
]);

const xml = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  parseTagValue: false,       // 全部保留字符串，自己转换，避免车号 "007" 变成 7
  parseAttributeValue: false,
  isArray: (name) => ARRAY_TAGS.has(name),
});

type Node = Record<string, any>;

function text(v: unknown): string | null {
  if (v === undefined || v === null) return null;
  if (typeof v === "object") return text((v as Node)["#text"]);
  const s = String(v).trim();
  return s === "" ? null : s;
}

function num(v: unknown): number | null {
  const s = text(v);
  if (s === null || s.startsWith("--")) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** 例如 "0,Medium" -> "Medium" */
function compound(v: unknown): string | null {
  const s = text(v);
  if (!s) return null;
  const i = s.indexOf(",");
  return i >= 0 ? s.slice(i + 1) : s;
}

interface Crossing { p0?: number; p1?: number; p2?: number }
/** Score 流：key = 车手名, 值 = 按 “已完成圈数” 索引的计时点 */
type ScoreMap = Map<string, Map<number, Crossing>>;

function parseScores(stream: Node | undefined): ScoreMap {
  const map: ScoreMap = new Map();
  if (!stream || typeof stream !== "object") return map;
  const re = /^(.*)\(\d+\) lap=(\d+) point=(\d) t=[-\d.]+ et=([\d.]+)/;
  for (const sc of (stream.Score ?? []) as Node[]) {
    const m = (text(sc) ?? "").match(re);
    if (!m) continue;
    const [, who, lap, point, et] = m;
    if (!map.has(who)) map.set(who, new Map());
    const laps = map.get(who)!;
    if (!laps.has(+lap)) laps.set(+lap, {});
    (laps.get(+lap)! as any)["p" + point] = +et;
  }
  return map;
}

const near = (a: number | undefined, b: number | undefined) =>
  a !== undefined && b !== undefined && Math.abs(a - b) < 0.01;

/**
 * Score 里 lap=k 表示“已完成 k 圈”：lap=k point=0 是第 k+1 圈的起点，point=1/2 是第 k+1 圈的 S1/S2 结束点。
 * 按 Esc 回车库（teleport）时，游戏会在同一时刻补写剩下的计时点，比如
 *   lap=3 point=2 + lap=4 point=0，或者 lap=3 point=0/1/2 + lap=4 point=0。
 * 这样的“过线”不是真的跑过去的。
 */
function isFakeCrossing(laps: Map<number, Crossing>, k: number): boolean {
  const c = laps.get(k);
  if (!c || c.p0 === undefined) return false;
  const prev = laps.get(k - 1);
  return near(c.p1, c.p0) || near(prev?.p1, c.p0) || near(prev?.p2, c.p0);
}

/** 这个 session 里有效圈的最快分段，用来判断重建出来的时间是不是真的 */
interface SessionBests { s1: number; s2: number; s3: number; lap: number }

function sessionBests(drivers: Node[]): SessionBests {
  const b = { s1: Infinity, s2: Infinity, s3: Infinity, lap: Infinity };
  for (const d of drivers) {
    for (const l of (d.Lap ?? []) as Node[]) {
      const t = num(l);
      if (t === null) continue;
      b.lap = Math.min(b.lap, t);
      for (const k of ["s1", "s2", "s3"] as const) {
        const v = num(l["@_" + k]);
        if (v !== null) b[k] = Math.min(b[k], v);
      }
    }
  }
  return b;
}

// 压线抄近路最多快一两秒；比全场最快还快 20% 以上的，只能是游戏补写的假计时点
// （比如 session 时间到了，所有还在赛道上的车被送回车库）
const PLAUSIBLE = 0.8;

/** 用 Score 流重建第 n 圈的真实用时和分段；出站圈 / 回车库 / 不合理的圈返回 null */
function reconstructLap(n: number, xmlStartEt: number | null, names: string[], scores: ScoreMap, bests: SessionBests) {
  for (const who of names) {
    const laps = scores.get(who);
    if (!laps) continue;
    const cur = laps.get(n - 1) ?? {};
    const finish = laps.get(n)?.p0;
    const start = cur.p0 ?? (n === 1 ? xmlStartEt ?? undefined : undefined); // 正赛第一圈从发车算
    if (start === undefined || finish === undefined) continue;
    if (isFakeCrossing(laps, n - 1) || isFakeCrossing(laps, n) || finish - start < 1) return null;
    const s1 = cur.p1 !== undefined ? round3(cur.p1 - start) : null;
    const s2 = cur.p1 !== undefined && cur.p2 !== undefined ? round3(cur.p2 - cur.p1) : null;
    const s3 = cur.p2 !== undefined ? round3(finish - cur.p2) : null;
    const time = round3(finish - start);
    const tooFast = (v: number | null, best: number) => v !== null && isFinite(best) && v < best * PLAUSIBLE;
    if (tooFast(time, bests.lap) || tooFast(s1, bests.s1) || tooFast(s2, bests.s2) || tooFast(s3, bests.s3)) return null;
    return { time, s1, s2, s3 };
  }
  return null;
}

function parseEntry(d: Node, scores: ScoreMap, bests: SessionBests): ParsedEntry {
  const name = text(d.Name) ?? "(unknown)";

  // 换手记录：<Swap startLap="1" endLap="1">队友</Swap>
  const swaps = ((d.Swap ?? []) as Node[]).map((s) => ({
    from: num(s["@_startLap"]) ?? 0,
    to: num(s["@_endLap"]) ?? Number.MAX_SAFE_INTEGER,
    who: text(s) ?? name,
  }));
  const driverForLap = (lap: number) =>
    swaps.find((s) => lap >= s.from && lap <= s.to)?.who ?? name;

  const allNames = [...new Set([name, ...swaps.map((s) => s.who)])];
  const lapList: ParsedLap[] = ((d.Lap ?? []) as Node[]).map((l, i) => {
    const n = num(l["@_num"]) ?? i + 1;
    const lapTime = num(l);
    const startEt = num(l["@_et"]);
    const rebuilt = reconstructLap(n, startEt, allNames, scores, bests); // 有效圈也用它补缺失的分段
    return {
      num: n,
      position: num(l["@_p"]),
      startEt,
      lapTime,
      rawTime: lapTime ?? rebuilt?.time ?? null,
      s1: num(l["@_s1"]) ?? rebuilt?.s1 ?? null,
      s2: num(l["@_s2"]) ?? rebuilt?.s2 ?? null,
      s3: num(l["@_s3"]) ?? rebuilt?.s3 ?? null,
      topSpeed: num(l["@_topspeed"]),
      fuel: num(l["@_fuel"]),
      frontCompound: compound(l["@_fcompound"]),
      rearCompound: compound(l["@_rcompound"]),
      pit: l["@_pit"] !== undefined,
      driverName: driverForLap(n),
    };
  });

  const aids = new Set<string>();
  for (const c of (d.ControlAndAids ?? []) as Node[]) {
    for (const a of (text(c) ?? "").split(",")) {
      const t = a.trim();
      if (t && t !== "PlayerControl" && t !== "UnknownControl") aids.add(t);
    }
  }


  return {
    name,
    carType: text(d.CarType),
    carClass: text(d.CarClass),
    carNumber: text(d.CarNumber),
    teamName: text(d.TeamName),
    vehName: text(d.VehName),
    position: num(d.Position),
    classPosition: num(d.ClassPosition),
    gridPos: num(d.GridPos),
    classGridPos: num(d.ClassGridPos),
    laps: num(d.Laps) ?? lapList.length,
    pitstops: num(d.Pitstops) ?? 0,
    bestLap: num(d.BestLapTime),
    finishStatus: text(d.FinishStatus),
    finishTime: num(d.FinishTime),
    dnfReason: text(d.DNFReason),
    aids: [...aids],
    drivers: allNames,
    lapList,
  };
}

function parseEvents(stream: Node | undefined): ParsedEvent[] {
  if (!stream || typeof stream !== "object") return [];
  const out: ParsedEvent[] = [];

  for (const t of (stream.TrackLimits ?? []) as Node[]) {
    const msg = text(t) ?? "";
    if (msg === "No Further Action") continue; // 只是警告记录，没有处罚
    out.push({
      type: "TrackLimits",
      driver: text(t["@_Driver"]),
      lap: num(t["@_Lap"]),
      et: num(t["@_et"]),
      points: num(t["@_WarningPoints"]),
      text: msg,
    });
  }
  for (const inc of (stream.Incident ?? []) as Node[]) {
    const msg = text(inc) ?? "";
    out.push({
      type: "Incident",
      driver: msg.match(/^(.+?)\(\d+\)/)?.[1] ?? null,
      lap: null,
      et: num(inc["@_et"]),
      points: null,
      text: msg,
    });
  }
  // <Sector> 里除了“刷新最快分段”，还有“XX reports new suspension damage”
  for (const sec of (stream.Sector ?? []) as Node[]) {
    const msg = text(sec) ?? "";
    if (!/damage/i.test(msg)) continue;
    out.push({
      type: "Damage",
      driver: msg.match(/^(.+?)\(\d+\)/)?.[1] ?? null,
      lap: null,
      et: num(sec["@_et"]),
      points: null,
      text: msg,
    });
  }
  for (const p of (stream.Penalty ?? []) as Node[]) {
    out.push({
      type: "Penalty",
      driver: text(p["@_Driver"]),
      lap: num(p["@_Lap"]),
      et: num(p["@_et"]),
      points: null,
      text: text(p) ?? "",
    });
  }
  // 游戏经常把同一条记录写两遍，去重
  const seen = new Set<string>();
  return out
    .filter((e) => {
      const k = `${e.type}|${e.driver}|${e.et}|${e.text}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => (a.et ?? 0) - (b.et ?? 0));
}

function round3(n: number) {
  return Math.round(n * 1000) / 1000;
}

export function parseResultsXml(content: string): ParsedSession[] {
  const doc = xml.parse(content) as Node;
  const rr = doc?.rFactorXML?.RaceResults as Node | undefined;
  if (!rr) throw new Error("不是 rFactor/LMU 成绩文件（找不到 RaceResults）");

  const sessions: ParsedSession[] = [];
  // 一个文件里可能有 Practice1 / Qualify / Warmup / Race 等节点，有 Driver 的就是一个 session
  for (const [tag, value] of Object.entries(rr)) {
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    const s = value as Node;
    if (!s.Driver && !s.Stream) continue;
    const scores = parseScores(s.Stream);
    const bests = sessionBests((s.Driver ?? []) as Node[]);

    sessions.push({
      sessionType: tag,
      startedAt: num(s.DateTime) ?? num(rr.DateTime),
      eventStartedAt: num(rr.DateTime),
      timeString: text(s.TimeString) ?? text(rr.TimeString),
      setting: text(rr.Setting),
      serverName: text(rr.ServerName),
      trackVenue: text(rr.TrackVenue),
      trackCourse: text(rr.TrackCourse),
      trackLength: num(rr.TrackLength),
      gameVersion: text(rr.GameVersion),
      raceLaps: num(rr.RaceLaps),
      raceTimeMinutes: num(s.Minutes) ?? num(rr.RaceTime),
      mostLapsCompleted: num(s.MostLapsCompleted),
      entries: ((s.Driver ?? []) as Node[]).map((d) => parseEntry(d, scores, bests)),
      events: parseEvents(s.Stream),
    });
  }
  return sessions;
}
