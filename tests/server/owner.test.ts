import type { Express } from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../../server/db";
import {
  bookingBody,
  createTestContext,
  insertBooking,
  LATER_TODAY,
  NOW,
} from "./helpers";

function ownerBookingBody(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return bookingBody({ startMin: 780, ...overrides });
}

describe("владелец: список и отмена", () => {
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

  it("показывает только предстоящие и идущие встречи, по порядку", async () => {
    now = LATER_TODAY;
    insertBooking(db, { date: "2026-12-11", startMin: 600, endMin: 630 });
    insertBooking(db, { date: "2026-12-14", startMin: 660, endMin: 690 });
    insertBooking(db, { date: "2026-12-14", startMin: 720, endMin: 780 });
    insertBooking(db, { date: "2026-12-14", startMin: 780, endMin: 810 });
    insertBooking(db, { date: "2026-12-15", startMin: 600, endMin: 630 });
    insertBooking(db, {
      date: "2026-12-14",
      startMin: 840,
      endMin: 870,
      status: "cancelled",
    });

    const response = await request(app).get("/api/bookings");

    expect(response.status).toBe(200);
    expect(
      response.body.map(
        (booking: { date: string; startMin: number }) =>
          `${booking.date} ${booking.startMin}`,
      ),
    ).toEqual(["2026-12-14 720", "2026-12-14 780", "2026-12-15 600"]);
  });

  it("отдаёт поля брони в списке", async () => {
    await request(app).post("/api/bookings").send(ownerBookingBody());

    const response = await request(app).get("/api/bookings");

    expect(response.body[0]).toMatchObject({
      meetingTypeId: 1,
      meetingTypeTitle: "Знакомство",
      date: "2026-12-14",
      startMin: 780,
      endMin: 810,
      guestName: "Анна",
      guestContact: "anna@example.com",
      comment: "Обсудить задачу",
      status: "active",
    });
  });

  it("отменяет бронь и освобождает слот", async () => {
    const created = await request(app)
      .post("/api/bookings")
      .send(ownerBookingBody());
    expect(created.status).toBe(201);

    const response = await request(app).post(
      `/api/bookings/${created.body.id}/cancel`,
    );

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("cancelled");

    const list = await request(app).get("/api/bookings");
    expect(
      list.body.some(
        (booking: { id: number }) => booking.id === created.body.id,
      ),
    ).toBe(false);

    const slots = await request(app).get("/api/meeting-types/1/slots");
    expect(
      slots.body[0].slots.some(
        (slot: { startMin: number }) => slot.startMin === 780,
      ),
    ).toBe(true);
  });

  it("сохраняет брони за пределами окна бронирования", async () => {
    insertBooking(db, { date: "2026-12-28", startMin: 600, endMin: 630 });

    const response = await request(app).get("/api/bookings");

    expect(
      response.body.some(
        (booking: { date: string }) => booking.date === "2026-12-28",
      ),
    ).toBe(true);
  });

  it("повторная отмена идемпотентна", async () => {
    const created = await request(app)
      .post("/api/bookings")
      .send(ownerBookingBody());

    const first = await request(app).post(
      `/api/bookings/${created.body.id}/cancel`,
    );
    const second = await request(app).post(
      `/api/bookings/${created.body.id}/cancel`,
    );

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.body.status).toBe("cancelled");
  });

  it("отдаёт 404 для несуществующей брони", async () => {
    const response = await request(app).post("/api/bookings/999/cancel");

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("BOOKING_NOT_FOUND");
  });

  it("отдаёт 400 для нечислового id", async () => {
    const response = await request(app).post("/api/bookings/abc/cancel");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("BAD_REQUEST");
  });
});
