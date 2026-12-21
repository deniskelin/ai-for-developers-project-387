import { expect, type Locator, type Page, test } from "@playwright/test";
import { formatTimeOfDay } from "../../shared/time";

type SlotDay = {
  date: string;
  slots: { startMin: number; endMin: number }[];
};

type MeetingType = { id: number; title: string };

const DURATION_MIN = 30;

function uniqueTitle(prefix: string): string {
  return `${prefix} ${Date.now().toString(36)}${Math.floor(
    Math.random() * 1_000,
  )}`;
}

/** Кнопки дней календаря с доступными слотами: имя содержит «слотов». */
function availableDayButtons(page: Page): Locator {
  return page.getByRole("button", { name: /слотов/ });
}

async function createMeetingTypeThroughOwnerUi(
  page: Page,
  typeTitle: string,
): Promise<void> {
  await page.goto("/owner?tab=types");
  await page.getByLabel("Название", { exact: true }).fill(typeTitle);
  await page
    .getByLabel("Длительность", { exact: true })
    .selectOption(String(DURATION_MIN));
  await page
    .getByLabel("Описание", { exact: true })
    .fill("Сквозной сценарий Playwright: гость записывается на встречу.");
  await page.getByRole("button", { name: "Создать тип" }).click();

  await expect(page.getByText(typeTitle, { exact: true })).toBeVisible();
}

async function openBookingPageForType(
  page: Page,
  typeTitle: string,
): Promise<void> {
  await page.goto("/booking");

  const card = page
    .locator('[data-slot="card"]')
    .filter({ hasText: typeTitle });

  await card.getByRole("link", { name: "Выбрать время" }).click();
  await expect(page.getByRole("heading", { name: typeTitle })).toBeVisible();
}

async function selectLastAvailableDay(page: Page): Promise<void> {
  const availableDays = availableDayButtons(page);

  await expect(availableDays.first()).toBeVisible();

  const lastDay = availableDays.last();
  const label = await lastDay.getAttribute("aria-label");
  await lastDay.click();

  const dateText = (label ?? "").split(" — ")[0];
  await expect(page.getByRole("heading", { name: dateText })).toBeVisible();
}

async function fillGuestForm(page: Page, guestName: string): Promise<void> {
  await page.getByLabel("Имя", { exact: true }).fill(guestName);
  await page.getByLabel("Контакт", { exact: true }).fill("e2e@example.com");
  await page
    .getByLabel("Комментарий", { exact: true })
    .fill("Проверка сквозного сценария.");
}

test("владелец создаёт тип, гость бронирует последний свободный день, бронь видна владельцу", async ({
  page,
}) => {
  const typeTitle = uniqueTitle("E2E-знакомство");
  const guestName = uniqueTitle("Гость Playwright");

  await createMeetingTypeThroughOwnerUi(page, typeTitle);
  await openBookingPageForType(page, typeTitle);
  await selectLastAvailableDay(page);

  const slot = page.getByRole("button", { name: /^\d{1,2}:\d{2}$/ }).first();

  await expect(slot).toBeVisible();
  await slot.click();

  await fillGuestForm(page, guestName);
  await page.getByRole("button", { name: "Подтвердить бронь" }).click();

  const confirmation = page
    .locator('[data-slot="card"]')
    .filter({ hasText: "Бронь подтверждена" });

  await expect(confirmation).toBeVisible();
  await expect(confirmation).toContainText(typeTitle);

  await page.goto("/owner");

  const bookingRow = page.getByRole("row").filter({ hasText: guestName });

  await expect(bookingRow).toContainText(typeTitle);
  await expect(bookingRow).toContainText("e2e@example.com");
});

test("занятый слот даёт понятное сообщение и возвращает к выбору времени", async ({
  page,
  request,
}) => {
  const typeTitle = uniqueTitle("E2E-конфликт");
  const guestName = uniqueTitle("Опоздавший гость");

  const created = await request.post("/api/meeting-types", {
    data: {
      title: typeTitle,
      description:
        "Слот занимают настоящим запросом между выбором и отправкой.",
      durationMin: DURATION_MIN,
    },
  });

  expect(created.status()).toBe(201);
  const type = (await created.json()) as MeetingType;

  const slotsResponse = await request.get(
    `/api/meeting-types/${type.id}/slots`,
  );

  expect(slotsResponse.status()).toBe(200);
  const days = (await slotsResponse.json()) as SlotDay[];
  const availableDays = days.filter((day) => day.slots.length > 0);
  const day = availableDays.at(-1);
  const slot = day?.slots[0];

  expect(slot).toBeDefined();
  if (!day || !slot) {
    throw new Error("В окне бронирования нет свободных слотов");
  }

  await page.goto(`/book/${type.id}`);

  const dayButtons = availableDayButtons(page);

  await expect(dayButtons.first()).toBeVisible();
  expect(await dayButtons.count()).toBe(availableDays.length);
  await selectLastAvailableDay(page);

  const slotTime = formatTimeOfDay(slot.startMin);

  await page.getByRole("button", { name: slotTime, exact: true }).click();
  await fillGuestForm(page, guestName);

  const occupied = await request.post("/api/bookings", {
    data: {
      meetingTypeId: type.id,
      date: day.date,
      startMin: slot.startMin,
      guestName: "Второй гость",
      guestContact: "second@example.com",
      comment: "",
    },
  });

  expect(occupied.status()).toBe(201);

  await page.getByRole("button", { name: "Подтвердить бронь" }).click();

  await expect(page.getByText("Время недоступно")).toBeVisible();
  await expect(
    page.getByText("Это время больше не свободно. Выберите другой слот."),
  ).toBeVisible();
  await expect(page.getByLabel("Имя", { exact: true })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: slotTime, exact: true }),
  ).toHaveCount(0);
});
