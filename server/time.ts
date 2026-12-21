import { addDays, BOOKING_WINDOW_DAYS } from "../shared/time";

export const MOSCOW_OFFSET_MIN = 180;
export const SCHEDULE_START_MIN = 10 * 60;
export const SCHEDULE_END_MIN = 18 * 60;
export const SLOT_STEP_MIN = 30;

export type MoscowNow = {
  date: string;
  minutes: number;
};

export function toMoscowNow(now: Date): MoscowNow {
  const moscow = new Date(now.getTime() + MOSCOW_OFFSET_MIN * 60_000);

  return {
    date: moscow.toISOString().slice(0, 10),
    minutes: moscow.getUTCHours() * 60 + moscow.getUTCMinutes(),
  };
}

export function bookingWindow(now: Date): {
  today: string;
  lastDay: string;
  nowMinutes: number;
} {
  const current = toMoscowNow(now);

  return {
    today: current.date,
    lastDay: addDays(current.date, BOOKING_WINDOW_DAYS - 1),
    nowMinutes: current.minutes,
  };
}
