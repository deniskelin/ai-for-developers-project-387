import type { Booking, MeetingType, SlotDay } from "@shared/schema";
import { BOOKING_WINDOW_DAYS } from "@shared/time";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { BookingCalendar } from "@/components/booking/BookingCalendar";
import { BookingConfirmation } from "@/components/booking/BookingConfirmation";
import { MessageCard } from "@/components/message-card";
import { Button } from "@/components/ui/button";
import { fetchMeetingTypes, fetchSlots } from "@/lib/api";
import { formatDays } from "@/lib/dates";
import { errorMessage } from "@/lib/errors";

export function BookPage() {
  const { typeId } = useParams();
  const numericId = Number.parseInt(typeId ?? "", 10);
  const [type, setType] = useState<MeetingType | null>(null);
  const [typeError, setTypeError] = useState<string | null>(null);
  const [loadingType, setLoadingType] = useState(true);
  const [slots, setSlots] = useState<SlotDay[] | null>(null);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [confirmed, setConfirmed] = useState<Booking | null>(null);
  const [typeReloadKey, setTypeReloadKey] = useState(0);
  const [slotsReloadKey, setSlotsReloadKey] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: typeReloadKey is an intentional retry trigger
  useEffect(() => {
    let cancelled = false;
    setLoadingType(true);
    setTypeError(null);
    setSlots(null);
    setSlotsError(null);

    fetchMeetingTypes()
      .then((types) => {
        if (cancelled) {
          return;
        }

        const found = types.find((item) => item.id === numericId);

        if (!found) {
          setType(null);
          setTypeError("Тип встречи не найден");
          return;
        }

        setType(found);
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

        setTypeError(errorMessage(error, "Не удалось загрузить тип встречи"));
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingType(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [numericId, typeReloadKey]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: slotsReloadKey is an intentional retry trigger
  useEffect(() => {
    if (!type) {
      return;
    }

    let cancelled = false;
    setLoadingSlots(true);
    setSlotsError(null);

    fetchSlots(type.id)
      .then((data) => {
        if (!cancelled) {
          setSlots(data);
        }
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

        setSlotsError(
          errorMessage(error, "Не удалось загрузить свободное время"),
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingSlots(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [type, slotsReloadKey]);

  const reloadSlots = () => {
    setSlotsReloadKey((key) => key + 1);
  };

  const handleBooked = (booking: Booking) => {
    setConfirmed(booking);
    reloadSlots();
  };

  const initialSlotsLoading = loadingSlots && slots === null;
  const windowDays = slots ? slots.slice(0, BOOKING_WINDOW_DAYS) : null;
  const hasAvailableSlots =
    windowDays?.some((day) => day.slots.length > 0) ?? false;

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/booking">← Все типы встреч</Link>
      </Button>

      {loadingType ? (
        <p className="text-muted-foreground">Загружаем тип встречи…</p>
      ) : null}

      {typeError ? (
        <MessageCard
          title="Не удалось открыть тип встречи"
          description={typeError}
          actionLabel="Повторить"
          onAction={() => setTypeReloadKey((key) => key + 1)}
        />
      ) : null}

      {type ? (
        <>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight">
              {type.title}
            </h1>
            <p className="text-muted-foreground">
              {type.durationMin} минут · {type.description}
            </p>
          </div>

          {confirmed ? (
            <BookingConfirmation
              booking={confirmed}
              onDone={() => setConfirmed(null)}
            />
          ) : null}

          {initialSlotsLoading ? (
            <div className="space-y-4" aria-busy="true">
              <div className="grid grid-cols-7 gap-2">
                {Array.from({ length: BOOKING_WINDOW_DAYS }).map((_, index) => (
                  <div
                    // biome-ignore lint/suspicious/noArrayIndexKey: skeleton
                    key={index}
                    className="h-14 animate-pulse rounded-lg bg-muted"
                  />
                ))}
              </div>
              <div className="h-9 w-64 animate-pulse rounded-md bg-muted" />
            </div>
          ) : null}

          {slotsError ? (
            <MessageCard
              title="Не удалось загрузить время"
              description={slotsError}
              actionLabel="Повторить"
              onAction={reloadSlots}
            />
          ) : null}

          {!confirmed &&
          !loadingSlots &&
          !slotsError &&
          windowDays &&
          !hasAvailableSlots ? (
            <MessageCard
              title="Свободного времени нет"
              description={`На ближайшие ${formatDays(
                BOOKING_WINDOW_DAYS,
              )} все слоты заняты. Попробуйте заглянуть позже.`}
              actionLabel="Обновить"
              onAction={reloadSlots}
            />
          ) : null}

          {!slotsError && windowDays && hasAvailableSlots ? (
            <BookingCalendar
              meetingType={type}
              days={windowDays}
              reloading={loadingSlots}
              onBooked={handleBooked}
              onReload={reloadSlots}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
