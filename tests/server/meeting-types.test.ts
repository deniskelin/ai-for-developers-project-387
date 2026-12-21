import type { Express } from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../../server/db";
import { createTestContext } from "./helpers";

describe("POST /api/meeting-types", () => {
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

  it("создаёт тип встречи и отдаёт его в списке", async () => {
    const response = await request(app).post("/api/meeting-types").send({
      title: "Консультация",
      description: "Разбор задачи",
      durationMin: 60,
    });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: 2,
      title: "Консультация",
      description: "Разбор задачи",
      durationMin: 60,
    });

    const list = await request(app).get("/api/meeting-types");
    expect(list.body).toContainEqual(response.body);
  });

  it("подставляет пустое описание", async () => {
    const response = await request(app)
      .post("/api/meeting-types")
      .send({ title: "Созвон", durationMin: 30 });

    expect(response.status).toBe(201);
    expect(response.body.description).toBe("");
  });

  it("отклоняет пустое название", async () => {
    const response = await request(app)
      .post("/api/meeting-types")
      .send({ title: "   ", durationMin: 30 });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.fields.title).toBe("Укажите название");
  });

  it("отклоняет слишком длинное название", async () => {
    const response = await request(app)
      .post("/api/meeting-types")
      .send({ title: "а".repeat(101), durationMin: 30 });

    expect(response.status).toBe(422);
    expect(response.body.error.fields.title).toBe(
      "Название не длиннее 100 символов",
    );
  });

  it("отклоняет длительность не по правилам", async () => {
    const response = await request(app)
      .post("/api/meeting-types")
      .send({ title: "Созвон", durationMin: 20 });

    expect(response.status).toBe(422);
    expect(response.body.error.fields.durationMin).toBe(
      "Длительность должна быть кратна 15 минутам",
    );
  });

  it("игнорирует неизвестные поля", async () => {
    const response = await request(app)
      .post("/api/meeting-types")
      .send({ title: "Созвон", durationMin: 30, extra: true });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: 2,
      title: "Созвон",
      description: "",
      durationMin: 30,
    });
  });

  it("отвечает 400 на битый JSON", async () => {
    const response = await request(app)
      .post("/api/meeting-types")
      .set("Content-Type", "application/json")
      .send('{"title":');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("BAD_REQUEST");
  });
});
