import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../server/app";
import { createDb } from "../../server/db";

describe("app shell", () => {
  const db = createDb(":memory:");
  const app = createApp(db);

  it("отвечает на /health", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("отдаёт список типов встреч", async () => {
    const response = await request(app).get("/api/meeting-types");

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      {
        id: 1,
        title: "Знакомство",
        description: "Короткий созвон, чтобы обсудить задачу и познакомиться.",
        durationMin: 30,
      },
    ]);
  });
});
