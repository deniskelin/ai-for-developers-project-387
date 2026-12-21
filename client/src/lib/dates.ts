import type { SlotRange } from "@shared/schema";
import { formatTimeOfDay } from "@shared/time";

const dayNumberFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  timeZone: "UTC",
});
const fullDateFormatter = new Intl.DateTimeFormat("ru-RU", {
  weekday: "short",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const weekdayFormatter = new Intl.DateTimeFormat("ru-RU", {
  weekday: "short",
  timeZone: "UTC",
});

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function parseDateKey(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export function formatLongDate(date: string): string {
  return capitalize(fullDateFormatter.format(parseDateKey(date)));
}

export function formatDayNumber(date: string): string {
  return dayNumberFormatter.format(parseDateKey(date));
}

export function formatWeekday(date: string): string {
  return capitalize(weekdayFormatter.format(parseDateKey(date)));
}

export function formatSlotRange(
  slot: Pick<SlotRange, "startMin" | "endMin">,
): string {
  return `${formatTimeOfDay(slot.startMin)}–${formatTimeOfDay(slot.endMin)}`;
}

export function formatBookingDuration(
  slot: Pick<SlotRange, "startMin" | "endMin">,
): string {
  return `${slot.endMin - slot.startMin} мин`;
}

export function formatDays(days: number): string {
  const mod100 = days % 100;
  const mod10 = days % 10;

  if (mod100 >= 11 && mod100 <= 14) {
    return `${days} дней`;
  }

  if (mod10 === 1) {
    return `${days} день`;
  }

  if (mod10 >= 2 && mod10 <= 4) {
    return `${days} дня`;
  }

  return `${days} дней`;
}

export function formatBookingWhen(slot: SlotRange): string {
  return `${formatLongDate(slot.date)}, ${formatSlotRange(slot)}`;
}
