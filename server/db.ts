import { mkdirSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

export type Db = Database.Database;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS meeting_types (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    duration_min INTEGER NOT NULL CHECK (duration_min BETWEEN 15 AND 120)
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    meeting_type_id INTEGER NOT NULL REFERENCES meeting_types(id),
    guest_name TEXT NOT NULL,
    guest_contact TEXT NOT NULL,
    comment TEXT NOT NULL DEFAULT '',
    date TEXT NOT NULL,
    start_min INTEGER NOT NULL,
    end_min INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled'))
  );

  CREATE INDEX IF NOT EXISTS bookings_date_idx ON bookings (date, status);
`;

function seed(db: Db): void {
  const row = db
    .prepare("SELECT COUNT(*) AS count FROM meeting_types")
    .get() as {
    count: number;
  };

  if (row.count > 0) {
    return;
  }

  db.prepare(
    "INSERT INTO meeting_types (title, description, duration_min) VALUES (?, ?, ?)",
  ).run(
    "Знакомство",
    "Короткий созвон, чтобы обсудить задачу и познакомиться.",
    30,
  );
}

export function createDb(
  dbPath = process.env.DB_PATH ?? "data/calendar.db",
): Db {
  if (dbPath !== ":memory:") {
    mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA);
  seed(db);

  return db;
}
