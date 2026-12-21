import type { MeetingType } from "@shared/schema";
import { BOOKING_WINDOW_DAYS } from "@shared/time";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { fetchMeetingTypes } from "@/lib/api";
import { formatDays } from "@/lib/dates";

export function GuestPage() {
  const [types, setTypes] = useState<MeetingType[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchMeetingTypes()
      .then(setTypes)
      .catch((reason: unknown) =>
        setError(
          reason instanceof Error
            ? reason.message
            : "Не удалось загрузить типы встреч",
        ),
      );
  }, []);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Выберите тип встречи
        </h1>
        <p className="text-muted-foreground">
          Запись без регистрации. Свободные слоты — на ближайшие{" "}
          {formatDays(BOOKING_WINDOW_DAYS)}.
        </p>
      </div>

      {error ? <p className="text-destructive">{error}</p> : null}

      {types === null && !error ? (
        <p className="text-muted-foreground">Загружаем типы встреч…</p>
      ) : null}

      {types?.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Пока нет типов встреч</CardTitle>
            <CardDescription>
              Владелец ещё не создал ни одного типа встречи.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        {types?.map((type) => (
          <Card key={type.id}>
            <CardHeader>
              <div className="flex items-start justify-between gap-4">
                <CardTitle>{type.title}</CardTitle>
                <Badge variant="secondary" className="tabular-nums">
                  {type.durationMin} мин
                </Badge>
              </div>
              <CardDescription>{type.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild>
                <Link to={`/book/${type.id}`}>Выбрать время</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
