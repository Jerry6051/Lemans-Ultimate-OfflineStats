// 使用 Node 自带的 SQLite（node:sqlite，Node 22.13+），不需要编译原生模块
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export type DB = DatabaseSync;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS files (
  id          INTEGER PRIMARY KEY,
  file_name   TEXT NOT NULL UNIQUE,
  file_hash   TEXT NOT NULL,
  imported_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id                  INTEGER PRIMARY KEY,
  file_id             INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  session_type        TEXT NOT NULL,   -- Practice1 / Qualify / Warmup / Race ...
  started_at          INTEGER,         -- unix 秒
  event_started_at    INTEGER,         -- 同一个活动（排位 + 正赛）共用
  time_string         TEXT,
  setting             TEXT,            -- Multiplayer / Offline
  server_name         TEXT,
  track_venue         TEXT,
  track_course        TEXT,
  track_length        REAL,
  game_version        TEXT,
  race_laps           INTEGER,
  race_minutes        INTEGER,
  most_laps_completed INTEGER
);

-- 每台车在一个 session 里的成绩
CREATE TABLE IF NOT EXISTS entries (
  id             INTEGER PRIMARY KEY,
  session_id     INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  name           TEXT NOT NULL,
  is_me          INTEGER NOT NULL DEFAULT 0,
  drivers        TEXT,               -- JSON 数组，所有开过这台车的人
  car_type       TEXT,
  car_class      TEXT,
  car_number     TEXT,
  team_name      TEXT,
  veh_name       TEXT,
  position       INTEGER,
  class_position INTEGER,
  grid_pos       INTEGER,
  class_grid_pos INTEGER,
  laps           INTEGER,
  pitstops       INTEGER,
  best_lap       REAL,
  finish_status  TEXT,
  finish_time    REAL,
  dnf_reason     TEXT,
  aids           TEXT                -- JSON 数组
);

CREATE TABLE IF NOT EXISTS laps (
  id             INTEGER PRIMARY KEY,
  entry_id       INTEGER NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  num            INTEGER NOT NULL,
  driver_name    TEXT,
  is_me          INTEGER NOT NULL DEFAULT 0,
  position       INTEGER,
  start_et       REAL,
  lap_time       REAL,               -- 官方圈速，无效圈为 NULL
  raw_time       REAL,               -- 实际用时（含无效圈）
  valid          INTEGER NOT NULL,
  s1 REAL, s2 REAL, s3 REAL,
  top_speed      REAL,
  fuel           REAL,
  front_compound TEXT,
  rear_compound  TEXT,
  pit            INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS events (
  id         INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  type       TEXT NOT NULL,
  driver     TEXT,
  is_me      INTEGER NOT NULL DEFAULT 0,
  lap        INTEGER,
  et         REAL,
  points     REAL,
  text       TEXT
);

CREATE INDEX IF NOT EXISTS idx_entries_session ON entries(session_id);
CREATE INDEX IF NOT EXISTS idx_laps_entry ON laps(entry_id);
CREATE INDEX IF NOT EXISTS idx_events_session ON events(session_id);
CREATE INDEX IF NOT EXISTS idx_sessions_started ON sessions(started_at);
`;

// 旧版本建的数据库缺的列，启动时自动补上
const MIGRATIONS: [table: string, column: string, type: string][] = [
  ["sessions", "event_started_at", "INTEGER"],
  ["entries", "grid_pos", "INTEGER"],
  ["entries", "class_grid_pos", "INTEGER"],
];

export function openDb(path: string): DB {
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;");
  db.exec(SCHEMA);
  for (const [table, column, type] of MIGRATIONS) {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
    if (!cols.some((c) => c.name === column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  }
  return db;
}
