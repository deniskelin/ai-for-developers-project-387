import type { Booking, MeetingType, SlotDay } from "@shared/schema";
import { BOOKING_WINDOW_DAYS, formatTimeOfDay, isWeekend } from "@shared/time";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  formatDayNumber,
  formatDays,
  formatLongDate,
  formatWeekday,
} from "@/lib/dates";
import { cn } from "@/lib/utils";
import { BookingForm } from "./BookingForm";

type Props = {
  meetingType: MeetingType;
  days: SlotDay[];
  reloading: boolean;
  onBooked: (booking: Booking) => void;
  onReload: () => void;
};

export function BookingCalendar({
  meetingType,
  days,
  reloading,
  onBooked,
  onReload,
}: Props) {
  const slotsByDate = useMemo(
    () => new Map(days.map((day) => [day.date, day.slots])),
    [days],
  );

  const firstAvailable = days.find((day) => day.slots.length > 0)?.date ?? null;
  const [selectedDate, setSelectedDate] = useState<string | null>(
    firstAvailable,
  );
  const [selectedStart, setSelectedStart] = useState<number | null>(null);
  const [conflict, setConflict] = useState(false);

  const selectedSlots = selectedDate
    ? (slotsByDate.get(selectedDate) ?? [])
    : [];

  const selectDay = (date: string) => {
    if ((slotsByDate.get(date)?.length ?? 0) === 0) {
      return;
    }

    setSelectedDate(date);
    setSelectedStart(null);
    setConflict(false);
  };

  const handleConflict = () => {
    setSelectedStart(null);
    setConflict(true);
    onReload();
  };

  const handleBooked = (booking: Booking) => {
    setSelectedStart(null);
    setConflict(false);
    onBooked(booking);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-6">
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {days.map((day) => {
            const { date, slots: dateSlots } = day;
            const available = dateSlots.length > 0;
            const selected = available && date === selectedDate;
            const reason = available
              ? `${dateSlots.length} слотов`
              : isWeekend(date)
                ? "Выходной"
                : "Нет свободного времени";

            return (
              <button
                key={date}
                type="button"
                disabled={!available}
                aria-disabled={!available}
                aria-current={selected ? "date" : undefined}
                aria-label={`${formatLongDate(date)} — ${reason}`}
                onClick={() => selectDay(date)}
                className={cn(
                  "rounded-lg border px-1 py-2 text-center transition-colors",
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : available
                      ? "bg-background hover:bg-accent"
                      : "cursor-not-allowed border-dashed bg-muted/40 text-muted-foreground/50",
                )}
              >
                <span className="block text-[10px] uppercase opacity-80">
                  {formatWeekday(date)}
                </span>
                <span className="block text-base font-semibold tabular-nums">
                  {formatDayNumber(date)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="text-lg font-semibold tabular-nums">
              {selectedDate ? formatLongDate(selectedDate) : "Выберите день"}
            </h3>
            <span className="text-xs text-muted-foreground">Europe/Moscow</span>
          </div>

          {reloading ? (
            <p role="status" className="text-xs text-muted-foreground">
              Обновляем свободное время…
            </p>
          ) : null}

          {selectedDate ? (
            selectedSlots.length > 0 ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {selectedSlots.map((slot) => (
                  <Button
                    key={slot.startMin}
                    variant={
                      selectedStart === slot.startMin ? "default" : "outline"
                    }
                    size="sm"
                    className="tabular-nums"
                    disabled={reloading}
                    onClick={() => {
                      setSelectedStart(slot.startMin);
                      setConflict(false);
                    }}
                  >
                    {formatTimeOfDay(slot.startMin)}
                  </Button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                На этот день свободного времени нет.
              </p>
            )
          ) : (
            <p className="text-sm text-muted-foreground">
              Дни без свободного времени неактивны.
            </p>
          )}
        </div>
      </div>

      {conflict ? (
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Время недоступно</CardTitle>
            <CardDescription>
              Это время больше не свободно. Выберите другой слот.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : selectedDate && selectedStart !== null ? (
        <BookingForm
          key={`${selectedDate}-${selectedStart}`}
          meetingType={meetingType}
          slot={{
            date: selectedDate,
            startMin: selectedStart,
            endMin: selectedStart + meetingType.durationMin,
          }}
          onBooked={handleBooked}
          onConflict={handleConflict}
          onClearSelection={() => setSelectedStart(null)}
        />
      ) : (
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Выберите время</CardTitle>
            <CardDescription>
              Свободные слоты на ближайшие {formatDays(BOOKING_WINDOW_DAYS)}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Выберите день и свободное время, чтобы заполнить данные.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
