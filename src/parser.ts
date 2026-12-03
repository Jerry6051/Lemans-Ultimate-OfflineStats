import { XMLParser } from "fast-xml-parser";
import { t } from "./i18n.ts";

export interface ParsedLap {
  num: number;
  position: number | null;
  startEt: number | null;
  lapTime: number | null;
  rawTime: number | null;
  s1: number | null;
  s2: number | null;
  s3: number | null;
  topSpeed: number | null;
  fuel: number | null;
  frontCompound: string | null;
  rearCompound: string | null;
  pit: boolean;
  driverName: string;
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
  gridPos: number | null;
  classGridPos: number | null;
  laps: number;
  pitstops: number;
  bestLap: number | null;
  finishStatus: string | null;
  finishTime: number | null;
  dnfReason: string | null;
  aids: string[];
  drivers: string[];
  lapList: ParsedLap[];
}

export interface ParsedEvent {
  type: string;
  driver: string | null;
  lap: number | null;
  et: number | null;
  points: number | null;
  text: string;
}

export interface ParsedSession {
  sessionType: string;
  startedAt: number | null;
  eventStartedAt: number | null;
  timeString: string | null;
  setting: string | null;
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
  parseTagValue: false,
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

function compound(v: unknown): string | null {
  const s = text(v);
  if (!s) return null;
  const i = s.indexOf(",");
  return i >= 0 ? s.slice(i + 1) : s;
}

interface Crossing { p0?: number; p1?: number; p2?: number }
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

function isFakeCrossing(laps: Map<number, Crossing>, k: number): boolean {
  const c = laps.get(k);
  if (!c || c.p0 === undefined) return false;
  const prev = laps.get(k - 1);
  return near(c.p1, c.p0) || near(prev?.p1, c.p0) || near(prev?.p2, c.p0);
}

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

const PLAUSIBLE = 0.8;

function reconstructLap(n: number, xmlStartEt: number | null, names: string[], scores: ScoreMap, bests: SessionBests) {
  for (const who of names) {
    const laps = scores.get(who);
    if (!laps) continue;
    const cur = laps.get(n - 1) ?? {};
    const finish = laps.get(n)?.p0;
    const start = cur.p0 ?? (n === 1 ? xmlStartEt ?? undefined : undefined);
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
    const rebuilt = reconstructLap(n, startEt, allNames, scores, bests);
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
    if (msg === "No Further Action") continue;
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
  if (!rr) throw new Error(t("notResultsFile"));

  const sessions: ParsedSession[] = [];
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
