import request from "supertest";
import { describe, expect, it } from "vitest";
import { createTestContext } from "./helpers";

describe("robots.txt", () => {
  const { app } = createTestContext();

  it("отдаёт валидный robots.txt как text/plain, а не HTML", async () => {
    const response = await request(app).get("/robots.txt");

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toMatch(/^text\/plain\b/);
    expect(response.text).toBe(
      ["User-agent: *", "Allow: /", "Disallow: /owner", ""].join("\n"),
    );
    expect(response.text).not.toMatch(/<html|<!doctype/i);
  });
});
