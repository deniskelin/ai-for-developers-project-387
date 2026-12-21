import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const port = 3200 + Math.floor(Math.random() * 500);
const dataDir = mkdtempSync(path.join(tmpdir(), "call-calendar-smoke-"));
const dbPath = path.join(dataDir, "smoke.db");

const child = spawn(process.execPath, ["dist/server/index.js"], {
  env: { ...process.env, PORT: String(port), DB_PATH: dbPath },
  stdio: ["ignore", "pipe", "pipe"],
});

let output = "";
child.stdout.on("data", (chunk) => {
  output += chunk.toString();
});
child.stderr.on("data", (chunk) => {
  output += chunk.toString();
});

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(pathname, options) {
  const response = await fetch(`http://127.0.0.1:${port}${pathname}`, options);
  return { status: response.status, body: await response.json() };
}

function postJson(pathname, body) {
  return request(pathname, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function parseMetaTags(html) {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];

  return tags.map((tag) => {
    const attributes = {};
    const body = tag
      .replace(/^<meta\b/i, "")
      .replace(/\/?>$/, "")
      .trim();
    const pattern =
      /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let match = pattern.exec(body);

    while (match !== null) {
      const name = match[1].toLowerCase();
      const value = match[2] ?? match[3] ?? match[4] ?? "";
      attributes[name] = value;
      match = pattern.exec(body);
    }

    return attributes;
  });
}

function assertMetaDescription(html, pathname) {
  const descriptions = parseMetaTags(html).filter(
    (attributes) => attributes.name?.toLowerCase() === "description",
  );

  if (descriptions.length !== 1) {
    throw new Error(
      `Ожидался ровно один meta description на ${pathname}, найдено ${descriptions.length}`,
    );
  }

  const content = (descriptions[0].content ?? "").trim();
  const words = content.split(/\s+/).filter(Boolean);

  if (content.length < 20 || words.length < 4 || !/[А-Яа-яЁё]/.test(content)) {
    throw new Error(
      `Meta description на ${pathname} пустой или не на русском: ${JSON.stringify(content)}`,
    );
  }
}

async function assertClientPage(pathname) {
  const response = await fetch(`http://127.0.0.1:${port}${pathname}`);
  const html = await response.text();
  if (response.status !== 200 || !html.includes('id="root"')) {
    throw new Error(`Собранный клиент не отдаётся на ${pathname}`);
  }

  assertMetaDescription(html, pathname);
}

async function assertRobotsTxt() {
  const response = await fetch(`http://127.0.0.1:${port}/robots.txt`);
  const body = await response.text();
  const contentType = response.headers.get("content-type") ?? "";
  const directives = ["User-agent: *", "Allow: /", "Disallow: /owner"];
  let previousIndex = -1;

  for (const directive of directives) {
    const index = body.indexOf(directive);
    if (index === -1 || index <= previousIndex) {
      throw new Error(
        `robots.txt не содержит директивы ${directive} в нужном порядке: ${JSON.stringify(body)}`,
      );
    }
    previousIndex = index;
  }

  if (
    response.status !== 200 ||
    !/^text\/plain\b/.test(contentType) ||
    /<html|<!doctype/i.test(body)
  ) {
    throw new Error(
      `Неожиданный ответ /robots.txt: ${response.status} ${contentType} ${JSON.stringify(body)}`,
    );
  }
}

try {
  let health = null;

  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (child.exitCode !== null) {
      break;
    }

    try {
      health = await request("/health");
      break;
    } catch {
      await wait(200);
    }
  }

  if (!health) {
    throw new Error(`Приложение не ответило на /health.\n${output}`);
  }

  if (health.status !== 200 || health.body.status !== "ok") {
    throw new Error(`Неожиданный ответ /health: ${JSON.stringify(health)}`);
  }

  const types = await request("/api/meeting-types");
  if (types.status !== 200 || !Array.isArray(types.body)) {
    throw new Error(
      `Неожиданный ответ /api/meeting-types: ${JSON.stringify(types)}`,
    );
  }

  const createdType = await postJson("/api/meeting-types", {
    title: "Smoke-встреча",
    description: "Проверка собранного приложения",
    durationMin: 30,
  });
  if (createdType.status !== 201 || typeof createdType.body.id !== "number") {
    throw new Error(
      `Не удалось создать тип встречи: ${JSON.stringify(createdType)}`,
    );
  }

  const slots = await request(
    `/api/meeting-types/${createdType.body.id}/slots`,
  );
  if (
    slots.status !== 200 ||
    !Array.isArray(slots.body) ||
    slots.body.length === 0
  ) {
    throw new Error(`Не удалось получить слоты: ${JSON.stringify(slots)}`);
  }

  const day = [...slots.body].reverse().find((item) => item.slots.length > 0);
  const slot = day?.slots[0];
  if (!day || !slot) {
    throw new Error(`В окне нет свободных слотов: ${JSON.stringify(slots)}`);
  }

  const booking = await postJson("/api/bookings", {
    meetingTypeId: createdType.body.id,
    date: day.date,
    startMin: slot.startMin,
    guestName: "Smoke",
    guestContact: "smoke@example.com",
    comment: "",
  });
  if (booking.status !== 201 || booking.body.status !== "active") {
    throw new Error(`Не удалось создать бронь: ${JSON.stringify(booking)}`);
  }

  const ownerList = await request("/api/bookings");
  if (
    ownerList.status !== 200 ||
    !ownerList.body.some((item) => item.id === booking.body.id)
  ) {
    throw new Error(
      `Бронь не появилась у владельца: ${JSON.stringify(ownerList)}`,
    );
  }

  const cancelled = await postJson(
    `/api/bookings/${booking.body.id}/cancel`,
    {},
  );
  if (cancelled.status !== 200 || cancelled.body.status !== "cancelled") {
    throw new Error(`Не удалось отменить бронь: ${JSON.stringify(cancelled)}`);
  }

  const afterCancel = await request("/api/bookings");
  if (afterCancel.body.some((item) => item.id === booking.body.id)) {
    throw new Error("Отменённая бронь осталась в списке владельца");
  }

  const slotsAfterCancel = await request(
    `/api/meeting-types/${createdType.body.id}/slots`,
  );
  const sameDay = slotsAfterCancel.body.find((item) => item.date === day.date);
  if (!sameDay?.slots.some((item) => item.startMin === slot.startMin)) {
    throw new Error("Слот не вернулся после отмены");
  }

  await assertClientPage("/");
  await assertClientPage("/booking");
  await assertRobotsTxt();

  console.log(
    "Smoke OK: сценарий записи, /health, /, /booking и /robots.txt отвечают 200",
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  child.kill();
  await new Promise((resolve) => {
    if (child.exitCode !== null) {
      resolve();
      return;
    }
    child.once("exit", resolve);
    setTimeout(resolve, 2000);
  });
  rmSync(dataDir, { recursive: true, force: true });
}
