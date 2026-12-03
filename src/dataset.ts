// 把数据库整理成一份完整的数据集（JSON）。
// 网页端所有统计都从这份数据算出来，所以同一份数据既能在线同步、存进浏览器离线看，
// 也能直接嵌进导出的单个 HTML 文件里。
import { createHash } from "node:crypto";
import type { DB } from "./db.ts";

export const DATASET_FORMAT = 1;

export interface DatasetLap {
  num: number;
  driver: string | null;
  me: boolean;
  pos: number | null;
  time: number | null;     // 官方圈速；无效圈为 null
  raw: number | null;      // 实际用时（含无效圈）
  valid: boolean;
  s1: number | null;
  s2: number | null;
  s3: number | null;
  top: number | null;
  tyre: string | null;
  pit: boolean;
}

export interface DatasetEntry {
  name: string;
  me: boolean;
  drivers: string[];
  car: string | null;
  carClass: string | null;
  number: string | null;
  team: string | null;
  pos: number | null;
  classPos: number | null;
  grid: number | null;
  laps: number;
  pitstops: number;
  best: number | null;
  status: string | null;
  finishTime: number | null;
  dnfReason: string | null;
  /** 只有你的车带每圈明细，别人的车只要汇总，数据量小很多 */
  lapList?: DatasetLap[];
}

export interface DatasetEvent {
  type: string;
  driver: string | null;
  me: boolean;
  lap: number | null;
  et: number | null;
  text: string;
}

export interface DatasetSession {
  id: number;
  type: string;
  startedAt: number | null;
  eventStartedAt: number | null;
  setting: string | null;
  server: string | null;
  track: string | null;
  trackLength: number | null;
  gameVersion: string | null;
  entries: DatasetEntry[];
  events: DatasetEvent[];
}

export interface Dataset {
  format: number;
  version: string;
  generatedAt: number;
  playerNames: string[];
  sessions: DatasetSession[];
}

/** 数据有没有变：导入 / 更新 / 改名字都会让它变 */
export function datasetVersion(db: DB, playerNames: string[]): string {
  const row = db.prepare("SELECT COUNT(*) AS n, MAX(id) AS maxId, SUM(imported_at) AS t FROM files").get() as {
    n: number;
    maxId: number | null;
    t: number | null;
  };
  return createHash("sha1")
    .update(`${DATASET_FORMAT}|${row.n}|${row.maxId}|${row.t}|${playerNames.join(",")}`)
    .digest("hex")
    .slice(0, 12);
}

const nn = (v: unknown) => (v === undefined ? null : (v as any));

export function buildDataset(db: DB, playerNames: string[]): Dataset {
  const sessions = db.prepare(`SELECT * FROM sessions ORDER BY started_at DESC, id DESC`).all() as any[];
  const entries = db.prepare(`SELECT * FROM entries ORDER BY session_id, position IS NULL, position`).all() as any[];
  const myLaps = db.prepare(`
    SELECT l.* FROM laps l JOIN entries e ON e.id = l.entry_id
    WHERE e.is_me = 1 ORDER BY l.entry_id, l.num`).all() as any[];
  const events = db.prepare(`SELECT * FROM events ORDER BY session_id, et`).all() as any[];

  const lapsByEntry = new Map<number, DatasetLap[]>();
  for (const l of myLaps) {
    if (!lapsByEntry.has(l.entry_id)) lapsByEntry.set(l.entry_id, []);
    lapsByEntry.get(l.entry_id)!.push({
      num: l.num,
      driver: l.driver_name,
      me: !!l.is_me,
      pos: l.position,
      time: l.lap_time,
      raw: l.raw_time,
      valid: !!l.valid,
      s1: l.s1,
      s2: l.s2,
      s3: l.s3,
      top: l.top_speed,
      tyre: l.front_compound,
      pit: !!l.pit,
    });
  }

  const entriesBySession = new Map<number, DatasetEntry[]>();
  for (const e of entries) {
    if (!entriesBySession.has(e.session_id)) entriesBySession.set(e.session_id, []);
    const entry: DatasetEntry = {
      name: e.name,
      me: !!e.is_me,
      drivers: JSON.parse(e.drivers ?? "[]"),
      car: e.car_type,
      carClass: e.car_class,
      number: e.car_number,
      team: e.team_name,
      pos: e.position,
      classPos: e.class_position,
      grid: nn(e.grid_pos),
      laps: e.laps,
      pitstops: e.pitstops,
      best: e.best_lap,
      status: e.finish_status,
      finishTime: e.finish_time,
      dnfReason: e.dnf_reason,
    };
    if (e.is_me) entry.lapList = lapsByEntry.get(e.id) ?? [];
    entriesBySession.get(e.session_id)!.push(entry);
  }

  const eventsBySession = new Map<number, DatasetEvent[]>();
  for (const ev of events) {
    if (!eventsBySession.has(ev.session_id)) eventsBySession.set(ev.session_id, []);
    eventsBySession.get(ev.session_id)!.push({
      type: ev.type,
      driver: ev.driver,
      me: !!ev.is_me,
      lap: ev.lap,
      et: ev.et,
      text: ev.text,
    });
  }

  return {
    format: DATASET_FORMAT,
    version: datasetVersion(db, playerNames),
    generatedAt: Math.floor(Date.now() / 1000),
    playerNames,
    sessions: sessions.map((s) => ({
      id: s.id,
      type: s.session_type,
      startedAt: s.started_at,
      eventStartedAt: nn(s.event_started_at),
      setting: s.setting,
      server: s.server_name,
      track: s.track_course,
      trackLength: s.track_length,
      gameVersion: s.game_version,
      entries: entriesBySession.get(s.id) ?? [],
      events: eventsBySession.get(s.id) ?? [],
    })),
  };
}
