import type { CreateMeetingTypeInput, MeetingType } from "../shared/schema";
import type { Db } from "./db";

export function listMeetingTypes(db: Db): MeetingType[] {
  return db
    .prepare(
      `SELECT id, title, description, duration_min AS durationMin
       FROM meeting_types
       ORDER BY id`,
    )
    .all() as MeetingType[];
}

export function getMeetingType(db: Db, id: number): MeetingType | undefined {
  return db
    .prepare(
      `SELECT id, title, description, duration_min AS durationMin
       FROM meeting_types
       WHERE id = ?`,
    )
    .get(id) as MeetingType | undefined;
}

export function createMeetingType(
  db: Db,
  input: CreateMeetingTypeInput,
): MeetingType {
  const result = db
    .prepare(
      `INSERT INTO meeting_types (title, description, duration_min)
       VALUES (?, ?, ?)`,
    )
    .run(input.title, input.description, input.durationMin);

  return {
    id: Number(result.lastInsertRowid),
    ...input,
  };
}
