import type { Express } from "express";
import request from "supertest";
import { createApp } from "../../server/app";
import { createDb, type Db } from "../../server/db";

export const NOW = new Date("2026-12-14T06:00:00.000Z");
export const LATER_TODAY = new Date("2026-12-14T09:30:00.000Z");

export function createTestContext(getNow: () => Date = () => NOW): {
  db: Db;
  app: Express;
} {
  const db = createDb(":memory:");
  return { db, app: createApp(db, { now: getNow }) };
}

export function insertBooking(
  db: Db,
  values: {
    meetingTypeId?: number;
    date: string;
    startMin: number;
    endMin: number;
    status?: "active" | "cancelled";
  },
): void {
  db.prepare(
    `INSERT INTO bookings
       (meeting_type_id, guest_name, guest_contact, comment, date, start_min, end_min, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    values.meetingTypeId ?? 1,
    "Гость",
    "guest@example.com",
    "",
    values.date,
    values.startMin,
    values.endMin,
    values.status ?? "active",
  );
}

export async function createType(
  app: Express,
  durationMin: number,
): Promise<number> {
  const response = await request(app)
    .post("/api/meeting-types")
    .send({ title: `Тип ${durationMin}`, durationMin });

  if (response.status !== 201) {
    throw new Error(
      `Не удалось создать тип: ${response.status} ${JSON.stringify(
        response.body,
      )}`,
    );
  }

  return response.body.id as number;
}

export function bookingBody(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    meetingTypeId: 1,
    date: "2026-12-14",
    startMin: 840,
    guestName: "Анна",
    guestContact: "anna@example.com",
    comment: "Обсудить задачу",
    ...overrides,
  };
}
