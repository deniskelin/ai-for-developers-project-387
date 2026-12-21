import type { Express } from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../../server/db";
import { createTestContext } from "./helpers";

describe("конверт ошибок", () => {
  let db: Db;
  let app: Express;

  beforeEach(() => {
    const context = createTestContext();
    db = context.db;
    app = context.app;
  });

  afterEach(() => {
    db.close();
  });

  it("отдаёт 404 для неизвестного маршрута API", async () => {
    const response = await request(app).get("/api/nope");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Маршрут не найден",
      },
    });
  });

  it("отдаёт 400 на необъектное тело запроса", async () => {
    const response = await request(app)
      .post("/api/bookings")
      .set("Content-Type", "application/json")
      .send("[]");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("BAD_REQUEST");
  });

  it("отдаёт 422 с русскими сообщениями для неверных типов полей", async () => {
    const response = await request(app).post("/api/bookings").send({
      meetingTypeId: "1",
      date: 5,
      startMin: "840",
      guestName: 5,
      guestContact: 5,
      comment: 5,
    });

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toEqual({
      meetingTypeId: "Выберите тип встречи",
      date: "Укажите дату",
      startMin: "Некорректное время",
      guestName: "Укажите имя",
      guestContact: "Укажите контакт",
      comment: "Некорректный комментарий",
    });
  });

  it("отдаёт 500 при непредвиденной ошибке", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      db.exec("DROP TABLE bookings");

      const response = await request(app).get("/api/bookings");

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe("INTERNAL_ERROR");
    } finally {
      errorSpy.mockRestore();
    }
  });
});
