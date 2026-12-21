import { BOOKING_WINDOW_DAYS } from "@shared/time";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { formatDays } from "@/lib/dates";

const steps = [
  {
    title: "Выберите формат",
    description: "У каждого типа встречи есть описание и длительность.",
  },
  {
    title: "Выберите свободное время",
    description: `Показываем только свободные слоты на ближайшие ${formatDays(
      BOOKING_WINDOW_DAYS,
    )}.`,
  },
  {
    title: "Подтвердите бронь",
    description: "Оставьте имя и контакт, регистрация не нужна.",
  },
];

const keyFacts = [
  { label: "Окно записи", value: `${formatDays(BOOKING_WINDOW_DAYS)} вперёд` },
  { label: "Часы", value: "Будни, 10:00–18:00" },
  { label: "Регистрация", value: "Не нужна" },
];

export function LandingPage() {
  return (
    <div className="space-y-20">
      <section className="space-y-7 pt-4 sm:pt-10">
        <p className="text-[11px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
          Запись на звонок
        </p>
        <h1 className="max-w-3xl text-4xl sm:text-6xl">
          Свободное время без переписки
        </h1>
        <p className="max-w-xl text-base text-muted-foreground sm:text-lg">
          Выберите тип встречи и свободное время на ближайшие{" "}
          {formatDays(BOOKING_WINDOW_DAYS)}. Встречи проходят по будням с 10:00
          до 18:00.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <Button asChild size="lg">
            <Link to="/booking">Записаться на встречу</Link>
          </Button>
          <span className="text-sm text-muted-foreground">
            Имя и контакт — два поля
          </span>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-[11px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
          Как это работает
        </h2>
        <ol className="border-t">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="grid gap-2 border-b py-5 sm:grid-cols-[3rem_1fr_18rem] sm:items-baseline"
            >
              <span className="text-sm text-muted-foreground tabular-nums">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="font-medium">{step.title}</span>
              <span className="text-sm text-muted-foreground">
                {step.description}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-6 border-t pt-8 sm:grid-cols-3">
        {keyFacts.map((fact) => (
          <div key={fact.label} className="space-y-1">
            <span className="text-[11px] tracking-[0.16em] text-muted-foreground uppercase">
              {fact.label}
            </span>
            <p className="text-sm font-medium">{fact.value}</p>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-6 border-t pt-10 sm:flex-row sm:items-end sm:justify-between">
        <h2 className="max-w-md text-2xl sm:text-3xl">
          Осталось выбрать время
        </h2>
        <Button asChild size="lg">
          <Link to="/booking">Записаться</Link>
        </Button>
      </section>
    </div>
  );
}
