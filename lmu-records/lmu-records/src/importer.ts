import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import type { DB } from "./db.ts";
import { parseResultsXml } from "./parser.ts";

export type ImportResult = "imported" | "updated" | "skipped";

/** 导入一个成绩文件。同名且内容没变就跳过；内容变了（比如游戏还在写）就重新导入。 */
export function importFile(db: DB, path: string, playerNames: string[]): ImportResult {
  const content = readFileSync(path, "utf8");
  const hash = createHash("sha1").update(content).digest("hex");
  const fileName = basename(path);

  const existing = db.prepare("SELECT id, file_hash FROM files WHERE file_name = ?").get(fileName) as
    | { id: number; file_hash: string }
    | undefined;
  if (existing && existing.file_hash === hash) return "skipped";

  const sessions = parseResultsXml(content); // 解析失败直接抛错，不会写一半
  const me = new Set(playerNames.map((n) => n.trim().toLowerCase()));
  const isMe = (n: string | null) => (n && me.has(n.trim().toLowerCase()) ? 1 : 0);

  db.exec("BEGIN");
  try {
    if (existing) db.prepare("DELETE FROM files WHERE id = ?").run(existing.id);
    const fileId = Number(
      db.prepare("INSERT INTO files (file_name, file_hash, imported_at) VALUES (?, ?, ?)")
        .run(fileName, hash, Math.floor(Date.now() / 1000)).lastInsertRowid,
    );

    const insSession = db.prepare(`INSERT INTO sessions
      (file_id, session_type, started_at, event_started_at, time_string, setting, server_name, track_venue,
       track_course, track_length, game_version, race_laps, race_minutes, most_laps_completed)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    const insEntry = db.prepare(`INSERT INTO entries
      (session_id, name, is_me, drivers, car_type, car_class, car_number, team_name, veh_name, position,
       class_position, grid_pos, class_grid_pos, laps, pitstops, best_lap, finish_status, finish_time,
       dnf_reason, aids)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    const insLap = db.prepare(`INSERT INTO laps
      (entry_id, num, driver_name, is_me, position, start_et, lap_time, raw_time, valid, s1, s2, s3,
       top_speed, fuel, front_compound, rear_compound, pit)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    const insEvent = db.prepare(`INSERT INTO events
      (session_id, type, driver, is_me, lap, et, points, text) VALUES (?,?,?,?,?,?,?,?)`);

    for (const s of sessions) {
      const sessionId = Number(insSession.run(
        fileId, s.sessionType, s.startedAt, s.eventStartedAt, s.timeString, s.setting, s.serverName, s.trackVenue,
        s.trackCourse, s.trackLength, s.gameVersion, s.raceLaps, s.raceTimeMinutes, s.mostLapsCompleted,
      ).lastInsertRowid);

      for (const e of s.entries) {
        const entryMe = e.drivers.some((d) => isMe(d)) ? 1 : 0;
        const entryId = Number(insEntry.run(
          sessionId, e.name, entryMe, JSON.stringify(e.drivers), e.carType, e.carClass, e.carNumber,
          e.teamName, e.vehName, e.position, e.classPosition, e.gridPos, e.classGridPos, e.laps, e.pitstops, e.bestLap,
          e.finishStatus, e.finishTime, e.dnfReason, JSON.stringify(e.aids),
        ).lastInsertRowid);

        for (const l of e.lapList) {
          insLap.run(
            entryId, l.num, l.driverName, isMe(l.driverName), l.position, l.startEt, l.lapTime, l.rawTime,
            l.lapTime !== null ? 1 : 0, l.s1, l.s2, l.s3, l.topSpeed, l.fuel, l.frontCompound,
            l.rearCompound, l.pit ? 1 : 0,
          );
        }
      }
      for (const ev of s.events) {
        insEvent.run(sessionId, ev.type, ev.driver, isMe(ev.driver), ev.lap, ev.et, ev.points, ev.text);
      }
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  return existing ? "updated" : "imported";
}

/** 导入一个文件，或者一个文件夹里所有的 .xml */
export function importPath(db: DB, path: string, playerNames: string[], log = console.log) {
  const files = statSync(path).isDirectory()
    ? readdirSync(path).filter((f) => f.toLowerCase().endsWith(".xml")).sort().map((f) => join(path, f))
    : [path];
  const count = { imported: 0, updated: 0, skipped: 0, failed: 0 };
  for (const f of files) {
    try {
      const r = importFile(db, f, playerNames);
      count[r]++;
      if (r !== "skipped") log(`[${r}] ${basename(f)}`);
    } catch (err) {
      count.failed++;
      log(`[failed] ${basename(f)}: ${(err as Error).message}`);
    }
  }
  return count;
}
