import { isWeekend } from "../shared/time";
import { SCHEDULE_END_MIN, SCHEDULE_START_MIN, SLOT_STEP_MIN } from "./time";

export function isWithinSchedule(startMin: number): boolean {
  return startMin >= SCHEDULE_START_MIN && startMin <= SCHEDULE_END_MIN;
}

export function isGridStart(startMin: number): boolean {
  return (
    isWithinSchedule(startMin) &&
    (startMin - SCHEDULE_START_MIN) % SLOT_STEP_MIN === 0
  );
}

export function fitsBeforeEnd(startMin: number, durationMin: number): boolean {
  return startMin + durationMin <= SCHEDULE_END_MIN;
}

export function isPastStart(
  date: string,
  startMin: number,
  today: string,
  nowMinutes: number,
): boolean {
  return date === today && startMin <= nowMinutes;
}

export function isBookableDate(
  date: string,
  today: string,
  lastDay: string,
): boolean {
  return date >= today && date <= lastDay && !isWeekend(date);
}

export function slotStarts(durationMin: number): number[] {
  const starts: number[] = [];

  for (
    let startMin = SCHEDULE_START_MIN;
    fitsBeforeEnd(startMin, durationMin);
    startMin += SLOT_STEP_MIN
  ) {
    starts.push(startMin);
  }

  return starts;
}
