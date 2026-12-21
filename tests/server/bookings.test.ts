import type { Express } from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../../server/db";
import {
  bookingBody,
  createTestContext,
  createType,
  LATER_TODAY,
  NOW,
} from "./helpers";

describe("POST /api/bookings", () => {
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

  it("создаёт бронь и рассчитывает конец на сервере", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .send(bookingBody({ guestName: "  Анна  ", comment: undefined }));

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: 1,
      meetingTypeId: 1,
      meetingTypeTitle: "Знакомство",
      date: "2026-12-14",
      startMin: 840,
      endMin: 870,
      guestName: "Анна",
      guestContact: "anna@example.com",
      comment: "",
      status: "active",
    });
  });

  it("убирает занятый слот из выдачи", async () => {
    await request(app).post("/api/bookings").send(bookingBody());

    const slots = await request(app).get("/api/meeting-types/1/slots");
    const starts = slots.body[0].slots.map(
      (slot: { startMin: number }) => slot.startMin,
    );

    expect(starts).not.toContain(840);
  });

  it("отдаёт 409 на тот же слот", async () => {
    await request(app).post("/api/bookings").send(bookingBody());
    const response = await request(app)
      .post("/api/bookings")
      .send(bookingBody());

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("SLOT_CONFLICT");
  });

  it("отдаёт 409 на пересечение с бронью другого типа", async () => {
    const typeId = await createType(app, 60);
    await request(app).post("/api/bookings").send(bookingBody());

    const response = await request(app)
      .post("/api/bookings")
      .send(bookingBody({ meetingTypeId: typeId, startMin: 810 }));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("SLOT_CONFLICT");
  });

  it("отдаёт 409, когда 30-минутная встреча попадает в середину 60-минутной", async () => {
    const hourTypeId = await createType(app, 60);
    await request(app)
      .post("/api/bookings")
      .send(bookingBody({ meetingTypeId: hourTypeId, startMin: 600 }));

    const halfHourTypeId = await createType(app, 30);
    const response = await request(app)
      .post("/api/bookings")
      .send(bookingBody({ meetingTypeId: halfHourTypeId, startMin: 630 }));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("SLOT_CONFLICT");
  });

  it("отклоняет выходной", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .send(bookingBody({ date: "2026-12-19" }));

    expect(response.status).toBe(422);
    expect(response.body.error.fields.date).toBe(
      "В этот день запись недоступна",
    );
  });

  it("отклоняет дату вне окна", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .send(bookingBody({ date: "2026-12-28" }));

    expect(response.status).toBe(422);
    expect(response.body.error.fields.date).toBe("Дата вне окна бронирования");
  });

  it("отклоняет старт не по сетке", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .send(bookingBody({ startMin: 615 }));

    expect(response.status).toBe(422);
    expect(response.body.error.fields.startMin).toBe("Выберите время из сетки");
  });

  it("отклоняет прошедший старт", async () => {
    now = LATER_TODAY;

    const response = await request(app)
      .post("/api/bookings")
      .send(bookingBody({ startMin: 600 }));

    expect(response.status).toBe(422);
    expect(response.body.error.fields.startMin).toBe("Это время уже прошло");
  });

  it("отклоняет время вне расписания", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .send(bookingBody({ startMin: 540 }));

    expect(response.status).toBe(422);
    expect(response.body.error.fields.startMin).toBe("Время вне расписания");
  });

  it("отклоняет встречу, которая не влезает до 18:00", async () => {
    const typeId = await createType(app, 60);

    const response = await request(app)
      .post("/api/bookings")
      .send(bookingBody({ meetingTypeId: typeId, startMin: 1050 }));

    expect(response.status).toBe(422);
    expect(response.body.error.fields.startMin).toBe(
      "Встреча не помещается до 18:00",
    );
  });

  it("отклоняет невалидные поля гостя", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .send(bookingBody({ guestName: "   ", guestContact: "" }));

    expect(response.status).toBe(422);
    expect(response.body.error.fields.guestName).toBe("Укажите имя");
    expect(response.body.error.fields.guestContact).toBe("Укажите контакт");
  });

  it("отдаёт 404 для неизвестного типа", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .send(bookingBody({ meetingTypeId: 999 }));

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("MEETING_TYPE_NOT_FOUND");
  });

  it("при гонке создаёт только одну бронь", async () => {
    // В одном процессе better-sqlite3 синхронный, поэтому запросы сериализуются.
    // Проверяем внешний контракт: второй запрос видит занятость и получает 409.
    const [first, second] = await Promise.all([
      request(app).post("/api/bookings").send(bookingBody()),
      request(app).post("/api/bookings").send(bookingBody()),
    ]);

    expect([first.status, second.status].sort()).toEqual([201, 409]);

    const count = db
      .prepare("SELECT COUNT(*) AS count FROM bookings WHERE status = 'active'")
      .get() as { count: number };
    expect(count.count).toBe(1);
  });
});
