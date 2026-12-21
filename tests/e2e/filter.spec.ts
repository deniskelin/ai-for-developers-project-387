import { type APIRequestContext, expect, test } from "@playwright/test";

type SlotDay = {
  date: string;
  slots: { startMin: number; endMin: number }[];
};

type MeetingType = { id: number; title: string };

function uniqueTitle(prefix: string): string {
  return `${prefix} ${Date.now().toString(36)}${Math.floor(
    Math.random() * 1_000,
  )}`;
}

async function createMeetingType(
  request: APIRequestContext,
  title: string,
): Promise<MeetingType> {
  const created = await request.post("/api/meeting-types", {
    data: {
      title,
      description: "Сквозной сценарий Playwright: фильтр предстоящих встреч.",
      durationMin: 30,
    },
  });

  expect(created.status()).toBe(201);

  return (await created.json()) as MeetingType;
}

async function availableSlots(
  request: APIRequestContext,
  typeId: number,
): Promise<{ date: string; startMin: number }[]> {
  const response = await request.get(`/api/meeting-types/${typeId}/slots`);

  expect(response.status()).toBe(200);

  const days = (await response.json()) as SlotDay[];

  return days.flatMap((day) =>
    day.slots.map((slot) => ({ date: day.date, startMin: slot.startMin })),
  );
}

async function bookSlot(
  request: APIRequestContext,
  typeId: number,
  slot: { date: string; startMin: number },
  guestName: string,
): Promise<void> {
  const response = await request.post("/api/bookings", {
    data: {
      meetingTypeId: typeId,
      date: slot.date,
      startMin: slot.startMin,
      guestName,
      guestContact: `${guestName.replace(/\s+/g, "-").toLowerCase()}@example.com`,
      comment: "",
    },
  });

  expect(response.status()).toBe(201);
}

test("фильтр предстоящих встреч работает в браузере: основной и соседний сценарии", async ({
  page,
  request,
}) => {
  const typeA = await createMeetingType(
    request,
    uniqueTitle("E2E-фильтр-Знакомство"),
  );
  const typeB = await createMeetingType(
    request,
    uniqueTitle("E2E-фильтр-Разбор"),
  );
  const typeEmpty = await createMeetingType(
    request,
    uniqueTitle("E2E-фильтр-Пусто"),
  );
  const guestA = uniqueTitle("Гость-А");
  const guestB = uniqueTitle("Гость-Б");
  const slots = await availableSlots(request, typeA.id);

  expect(slots.length).toBeGreaterThanOrEqual(2);

  await bookSlot(request, typeA.id, slots[0], guestA);
  await bookSlot(request, typeB.id, slots[1], guestB);

  await page.goto("/owner");

  const filter = page.getByRole("combobox", { name: "Тип встречи" });

  await expect(filter).toBeVisible();
  await expect(filter.locator("option").first()).toHaveText("Все типы");
  await expect(filter.locator("option")).toContainText([
    typeA.title,
    typeB.title,
    typeEmpty.title,
  ]);
  await expect(page.getByRole("row").filter({ hasText: guestA })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: guestB })).toBeVisible();
  expect(new URL(page.url()).search).not.toContain("type");

  await filter.selectOption(String(typeA.id));

  await expect(filter).toHaveValue(String(typeA.id));
  await expect(page.getByText("Записей: 1")).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: guestA })).toBeVisible();
  await expect(page.getByText(guestB)).toHaveCount(0);
  expect(new URL(page.url()).search).not.toContain("type");

  await filter.selectOption("");

  await expect(filter).toHaveValue("");
  await expect(page.getByRole("row").filter({ hasText: guestA })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: guestB })).toBeVisible();

  await filter.selectOption(String(typeEmpty.id));

  await expect(filter).toHaveValue(String(typeEmpty.id));
  await expect(page.getByText("Записей: 0")).toBeVisible();
  await expect(
    page.getByText("У этого типа встречи пока нет записей"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Показать все типы" }).click();
  await expect(filter).toHaveValue("");
  await expect(page.getByRole("row").filter({ hasText: guestA })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: guestB })).toBeVisible();
});

test("фильтр доступен на мобильной раскладке и управляется с клавиатуры", async ({
  page,
  request,
}) => {
  const typeA = await createMeetingType(
    request,
    uniqueTitle("E2E-мобильный-А"),
  );
  const typeB = await createMeetingType(
    request,
    uniqueTitle("E2E-мобильный-Б"),
  );
  const guestA = uniqueTitle("Мобильный гость А");
  const guestB = uniqueTitle("Мобильный гость Б");
  const slots = await availableSlots(request, typeA.id);

  expect(slots.length).toBeGreaterThanOrEqual(2);

  await bookSlot(request, typeA.id, slots[0], guestA);
  await bookSlot(request, typeB.id, slots[1], guestB);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/owner");

  const filter = page.getByRole("combobox", { name: "Тип встречи" });

  await expect(filter).toBeVisible();
  await filter.focus();
  await expect(filter).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(filter).not.toHaveValue("");

  await filter.selectOption(String(typeA.id));
  await expect(filter).toHaveValue(String(typeA.id));
  await expect(page.getByText(guestA).last()).toBeVisible();
  await expect(page.getByText(guestB)).toHaveCount(0);

  await filter.selectOption("");
  await expect(filter).toHaveValue("");
  await expect(page.getByText(guestA).last()).toBeVisible();
  await expect(page.getByText(guestB).last()).toBeVisible();
});
