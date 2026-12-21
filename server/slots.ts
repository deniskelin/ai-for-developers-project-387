import type { Slot, SlotDay, SlotRange } from "../shared/schema";
import { addDays, isWeekend } from "../shared/time";
import type { Db } from "./db";
import { isPastStart, slotStarts } from "./schedule";
import { bookingWindow } from "./time";

export type { Slot, SlotDay };

type BookingInterval = SlotRange;

export function getActiveIntervals(
  db: Db,
  from: string,
  to: string,
): BookingInterval[] {
  return db
    .prepare(
      `SELECT date, start_min AS startMin, end_min AS endMin
       FROM bookings
       WHERE status = 'active' AND date BETWEEN ? AND ?`,
    )
    .all(from, to) as BookingInterval[];
}

export function buildSlotDays(params: {
  today: string;
  lastDay: string;
  nowMinutes: number;
  durationMin: number;
  bookings: BookingInterval[];
}): SlotDay[] {
  const { today, lastDay, nowMinutes, durationMin, bookings } = params;
  const days: SlotDay[] = [];

  for (let date = today; date <= lastDay; date = addDays(date, 1)) {
    const slots: Slot[] = [];

    if (!isWeekend(date)) {
      for (const startMin of slotStarts(durationMin)) {
        if (isPastStart(date, startMin, today, nowMinutes)) {
          continue;
        }

        const endMin = startMin + durationMin;
        const overlaps = bookings.some(
          (booking) =>
            booking.date === date &&
            booking.startMin < endMin &&
            booking.endMin > startMin,
        );

        if (!overlaps) {
          slots.push({ startMin, endMin });
        }
      }
    }

    days.push({ date, slots });
  }

  return days;
}

export function getSlotsForType(
  db: Db,
  durationMin: number,
  now: Date,
): SlotDay[] {
  const { today, lastDay, nowMinutes } = bookingWindow(now);

  return buildSlotDays({
    today,
    lastDay,
    nowMinutes,
    durationMin,
    bookings: getActiveIntervals(db, today, lastDay),
  });
}
