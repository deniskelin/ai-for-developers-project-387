import type { Express } from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../../server/db";
import type { SlotDay } from "../../shared/schema";
import { addDays } from "../../shared/time";
import {
  createTestContext,
  createType,
  insertBooking,
  LATER_TODAY,
  NOW,
} from "./helpers";

const FIRST_DAY = "2026-12-14";
const LAST_DAY = "2026-12-27";

function dayAt(body: SlotDay[], date: string): SlotDay {
  const day = body.find((item) => item.date === date);

  if (!day) {
    throw new Error(`В ответе нет дня ${date}`);
  }

  return day;
}

describe("GET /api/meeting-types/:id/slots", () => {
  let db: Db;
  let app: Express;
  let now: Date;

  beforeEach(() => {
    now = NOW;
    const context = createTestContext(() => now);
    db = context.db;
    app = context.app;
  });

  afterEach(() => {
    db.close();
  });

  it("отдаёт все 14 дней окна, включая выходные", async () => {
    const response = await request(app).get("/api/meeting-types/1/slots");

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(14);
    expect(response.body[0].date).toBe(FIRST_DAY);
    expect(response.body.at(-1).date).toBe(LAST_DAY);

    const monday = dayAt(response.body, "2026-12-14");
    expect(monday.slots[0]).toEqual({ startMin: 600, endMin: 630 });
    expect(monday.slots.at(-1)).toEqual({ startMin: 1050, endMin: 1080 });
    expect(monday.slots).toHaveLength(16);

    expect(dayAt(response.body, "2026-12-19").slots).toEqual([]);
  });

  it("не отдаёт пятнадцатый день окна", async () => {
    const response = await request(app).get("/api/meeting-types/1/slots");
    const dates = response.body.map((day: SlotDay) => day.date);

    expect(dates).not.toContain(addDays(LAST_DAY, 1));
  });

  it("не предлагает слот, который не влезает до 18:00", async () => {
    const typeId = await createType(app, 60);
    const response = await request(app).get(
      `/api/meeting-types/${typeId}/slots`,
    );

    const monday = dayAt(response.body, "2026-12-14");
    expect(monday.slots.at(-1)).toEqual({ startMin: 1020, endMin: 1080 });
    expect(
      monday.slots.some((slot: { startMin: number }) => slot.startMin === 1050),
    ).toBe(false);
  });

  it("позволяет 15-минутной встрече начаться в 17:30", async () => {
    const typeId = await createType(app, 15);
    const response = await request(app).get(
      `/api/meeting-types/${typeId}/slots`,
    );

    expect(dayAt(response.body, "2026-12-14").slots.at(-1)).toEqual({
      startMin: 1050,
      endMin: 1065,
    });
  });

  it("исключает прошедшие старты сегодня", async () => {
    now = LATER_TODAY;

    const response = await request(app).get("/api/meeting-types/1/slots");

    expect(dayAt(response.body, "2026-12-14").slots[0]).toEqual({
      startMin: 780,
      endMin: 810,
    });
  });

  it("исключает слот, занятый бронью того же типа", async () => {
    insertBooking(db, {
      date: "2026-12-14",
      startMin: 840,
      endMin: 870,
    });

    const response = await request(app).get("/api/meeting-types/1/slots");

    expect(
      dayAt(response.body, "2026-12-14").slots.some(
        (slot: { startMin: number }) => slot.startMin === 840,
      ),
    ).toBe(false);
  });

  it("исключает пересечения с бронью другого типа", async () => {
    const typeId = await createType(app, 60);
    insertBooking(db, {
      date: "2026-12-14",
      startMin: 840,
      endMin: 870,
    });

    const response = await request(app).get(
      `/api/meeting-types/${typeId}/slots`,
    );
    const starts = dayAt(response.body, "2026-12-14").slots.map(
      (slot: { startMin: number }) => slot.startMin,
    );

    expect(starts).not.toContain(810);
    expect(starts).not.toContain(840);
    expect(starts).toContain(870);
  });

  it("не предлагает 630 в слотах 30-минутного типа под 60-минутной бронью", async () => {
    const hourTypeId = await createType(app, 60);
    const halfHourTypeId = await createType(app, 30);
    insertBooking(db, {
      meetingTypeId: hourTypeId,
      date: FIRST_DAY,
      startMin: 600,
      endMin: 660,
    });

    const response = await request(app).get(
      `/api/meeting-types/${halfHourTypeId}/slots`,
    );
    const starts = dayAt(response.body, FIRST_DAY).slots.map(
      (slot: { startMin: number }) => slot.startMin,
    );

    expect(starts).not.toContain(600);
    expect(starts).not.toContain(630);
    expect(starts).toContain(660);
  });

  it("не учитывает отменённые брони", async () => {
    insertBooking(db, {
      date: "2026-12-14",
      startMin: 840,
      endMin: 870,
      status: "cancelled",
    });

    const response = await request(app).get("/api/meeting-types/1/slots");

    expect(
      dayAt(response.body, "2026-12-14").slots.some(
        (slot: { startMin: number }) => slot.startMin === 840,
      ),
    ).toBe(true);
  });

  it("возвращает пустые слоты у всех дней, если всё занято", async () => {
    for (let offset = 0; offset < 14; offset += 1) {
      const date = addDays(FIRST_DAY, offset);
      insertBooking(db, { date, startMin: 600, endMin: 1080 });
    }

    const response = await request(app).get("/api/meeting-types/1/slots");

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(14);
    expect(
      response.body.every(
        (day: { slots: unknown[] }) => day.slots.length === 0,
      ),
    ).toBe(true);
  });

  it("отдаёт 404 для неизвестного типа", async () => {
    const response = await request(app).get("/api/meeting-types/999/slots");

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("MEETING_TYPE_NOT_FOUND");
  });

  it("отдаёт 400 для нечислового id", async () => {
    const response = await request(app).get("/api/meeting-types/abc/slots");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("BAD_REQUEST");
  });
});
