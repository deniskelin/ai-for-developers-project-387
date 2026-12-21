import type { FieldErrors, MeetingType } from "@shared/schema";
import { createMeetingTypeSchema } from "@shared/schema";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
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
import { Field } from "@/components/ui/field";
import { Input, inputStyles } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, createMeetingType, fetchMeetingTypes } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { focusFirstError } from "@/lib/focus-first-error";
import { useFieldErrors } from "@/lib/use-field-errors";
import { toFieldErrors } from "@/lib/validation";

const DURATIONS = [15, 30, 45, 60, 75, 90, 105, 120];

export function MeetingTypesPanel() {
  const [types, setTypes] = useState<MeetingType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [durationMin, setDurationMin] = useState(30);
  const { fieldErrors, setFieldErrors, clearField } = useFieldErrors();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const durationRef = useRef<HTMLSelectElement>(null);

  const loadTypes = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      setTypes(await fetchMeetingTypes());
    } catch (reason) {
      setError(errorMessage(reason, "Не удалось загрузить типы встреч"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTypes();
  }, [loadTypes]);

  const focusFirstField = (errors: FieldErrors) => {
    focusFirstError(errors, [
      { field: "title", ref: titleRef },
      { field: "description", ref: descriptionRef },
      { field: "durationMin", ref: durationRef },
    ]);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const parsed = createMeetingTypeSchema.safeParse({
      title,
      description,
      durationMin,
    });

    if (!parsed.success) {
      const errors = toFieldErrors(parsed.error);
      setFieldErrors(errors);
      focusFirstField(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      await createMeetingType(parsed.data);
      setTitle("");
      setDescription("");
      setDurationMin(30);
      await loadTypes();
    } catch (reason) {
      if (reason instanceof ApiError) {
        if (reason.fields && Object.keys(reason.fields).length > 0) {
          setFieldErrors(reason.fields);
          focusFirstField(reason.fields);
        } else {
          setFormError(reason.message);
        }
      } else {
        setFormError("Не удалось создать тип встречи");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Новый тип встречи</CardTitle>
          <CardDescription>
            Название, описание и длительность. Тип сразу станет доступен гостям.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            {formError ? (
              <div
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {formError}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
              <Field
                label="Название"
                htmlFor="type-title"
                error={fieldErrors.title}
              >
                <Input
                  id="type-title"
                  ref={titleRef}
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    clearField("title");
                  }}
                  placeholder="Знакомство"
                  required
                  aria-invalid={Boolean(fieldErrors.title)}
                  aria-describedby={
                    fieldErrors.title ? "type-title-error" : undefined
                  }
                />
              </Field>

              <Field
                label="Длительность"
                htmlFor="type-duration"
                error={fieldErrors.durationMin}
              >
                <select
                  id="type-duration"
                  ref={durationRef}
                  className={inputStyles}
                  value={durationMin}
                  onChange={(event) => {
                    setDurationMin(Number(event.target.value));
                    clearField("durationMin");
                  }}
                  aria-invalid={Boolean(fieldErrors.durationMin)}
                  aria-describedby={
                    fieldErrors.durationMin ? "type-duration-error" : undefined
                  }
                >
                  {DURATIONS.map((duration) => (
                    <option key={duration} value={duration}>
                      {duration} минут
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field
              label="Описание"
              htmlFor="type-description"
              error={fieldErrors.description}
            >
              <Textarea
                id="type-description"
                ref={descriptionRef}
                value={description}
                onChange={(event) => {
                  setDescription(event.target.value);
                  clearField("description");
                }}
                placeholder="Короткий созвон, чтобы обсудить задачу"
                rows={3}
                aria-invalid={Boolean(fieldErrors.description)}
                aria-describedby={
                  fieldErrors.description ? "type-description-error" : undefined
                }
              />
            </Field>

            <Button type="submit" disabled={submitting}>
              {submitting ? "Сохраняем…" : "Создать тип"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <p className="text-muted-foreground">Загружаем типы встреч…</p>
      ) : null}

      {error ? (
        <MessageCard
          title="Не удалось загрузить типы"
          description={error}
          actionLabel="Повторить"
          onAction={() => void loadTypes()}
        />
      ) : null}

      {!loading && !error && types.length === 0 ? (
        <MessageCard
          title="Пока нет типов встреч"
          description="Создайте первый тип в форме выше — он сразу появится у гостей."
          actionLabel="Создать тип"
          onAction={() => {
            titleRef.current?.scrollIntoView({
              behavior: "smooth",
              block: "center",
            });
            titleRef.current?.focus();
          }}
        />
      ) : null}

      {!loading && !error && types.length > 0 ? (
        <div className="divide-y rounded-xl border">
          {types.map((type) => (
            <div
              key={type.id}
              className="flex items-start justify-between gap-4 p-4"
            >
              <div className="min-w-0 space-y-1">
                <p className="font-medium">{type.title}</p>
                <p className="text-sm text-muted-foreground">
                  {type.description || "Без описания"}
                </p>
              </div>
              <Badge variant="secondary" className="shrink-0 tabular-nums">
                {type.durationMin} мин
              </Badge>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
