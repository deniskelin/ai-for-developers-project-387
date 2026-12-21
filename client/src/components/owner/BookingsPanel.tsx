import type { Booking } from "@shared/schema";
import { useCallback, useEffect, useState } from "react";
import { MessageCard } from "@/components/message-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cancelBooking, fetchBookings } from "@/lib/api";
import { formatBookingDuration, formatBookingWhen } from "@/lib/dates";
import { errorMessage } from "@/lib/errors";

type Props = {
  onGoToTypes: () => void;
};

export function BookingsPanel({ onGoToTypes }: Props) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    setCancelError(null);

    try {
      setBookings(await fetchBookings());
    } catch (reason) {
      setError(
        errorMessage(reason, "Не удалось загрузить предстоящие встречи"),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleCancel = async (id: number) => {
    setCancelError(null);
    setCancellingId(id);

    try {
      await cancelBooking(id);
      setBookings((current) => current.filter((booking) => booking.id !== id));
      setConfirmingId(null);
    } catch (reason) {
      setCancelError(errorMessage(reason, "Не удалось отменить бронь"));
    } finally {
      setCancellingId(null);
    }
  };

  const cancelControls = (booking: Booking) => {
    if (confirmingId !== booking.id) {
      return (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setConfirmingId(booking.id);
            setCancelError(null);
          }}
        >
          Отменить
        </Button>
      );
    }

    return (
      <div className="flex flex-wrap items-center gap-1">
        <span className="text-xs text-muted-foreground">Точно отменить?</span>
        <Button
          size="sm"
          variant="outline"
          className="text-destructive"
          onClick={() => void handleCancel(booking.id)}
          disabled={cancellingId === booking.id}
        >
          {cancellingId === booking.id ? "Отменяем…" : "Да"}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setConfirmingId(null)}
          disabled={cancellingId === booking.id}
        >
          Нет
        </Button>
      </div>
    );
  };

  if (loading) {
    return (
      <p className="text-muted-foreground">Загружаем предстоящие встречи…</p>
    );
  }

  if (error) {
    return (
      <MessageCard
        title="Не удалось загрузить встречи"
        description={error}
        actionLabel="Повторить"
        onAction={() => void loadBookings()}
      />
    );
  }

  if (bookings.length === 0) {
    return (
      <MessageCard
        title="Пока нет записей"
        description="Когда гости запишутся, встречи появятся здесь."
        actionLabel="Перейти к типам встреч"
        onAction={onGoToTypes}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Записей: {bookings.length}
        </p>
        <Button size="sm" variant="ghost" onClick={() => void loadBookings()}>
          Обновить
        </Button>
      </div>

      {cancelError ? (
        <p role="alert" className="text-sm text-destructive">
          {cancelError}
        </p>
      ) : null}

      <div className="hidden overflow-hidden rounded-xl border md:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs tracking-wide text-muted-foreground uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Когда</th>
              <th className="px-4 py-3 font-medium">Тип</th>
              <th className="px-4 py-3 font-medium">Гость</th>
              <th className="px-4 py-3 font-medium">Контакт</th>
              <th className="px-4 py-3 font-medium">Длительность</th>
              <th className="px-4 py-3 font-medium">
                <span className="sr-only">Действия</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {bookings.map((booking) => (
              <tr key={booking.id} className="align-top">
                <td className="px-4 py-3">
                  <p className="font-medium whitespace-nowrap tabular-nums">
                    {formatBookingWhen(booking)}
                  </p>
                </td>
                <td className="px-4 py-3">{booking.meetingTypeTitle}</td>
                <td className="px-4 py-3">
                  <p className="font-medium">{booking.guestName}</p>
                  {booking.comment ? (
                    <p className="mt-1 text-xs break-words text-muted-foreground">
                      {booking.comment}
                    </p>
                  ) : null}
                </td>
                <td className="max-w-[220px] break-words px-4 py-3">
                  {booking.guestContact}
                </td>
                <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                  {formatBookingDuration(booking)}
                </td>
                <td className="px-4 py-3 text-right">
                  {cancelControls(booking)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 md:hidden">
        {bookings.map((booking) => (
          <Card key={booking.id}>
            <CardHeader className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle className="text-base tabular-nums">
                    {formatBookingWhen(booking)}
                  </CardTitle>
                  <CardDescription className="tabular-nums">
                    {formatBookingDuration(booking)}
                  </CardDescription>
                </div>
                <Badge variant="secondary" className="shrink-0">
                  {booking.meetingTypeTitle}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-sm font-medium">{booking.guestName}</p>
                <p className="text-sm break-words text-muted-foreground">
                  {booking.guestContact}
                </p>
                {booking.comment ? (
                  <p className="mt-1 text-sm break-words text-muted-foreground">
                    {booking.comment}
                  </p>
                ) : null}
              </div>
              {cancelControls(booking)}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
