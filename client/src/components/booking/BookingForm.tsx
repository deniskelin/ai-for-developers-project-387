import type {
  Booking,
  FieldErrors,
  MeetingType,
  SlotRange,
} from "@shared/schema";
import { createBookingSchema } from "@shared/schema";
import { type FormEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, createBooking } from "@/lib/api";
import { formatLongDate, formatSlotRange } from "@/lib/dates";
import { focusFirstError } from "@/lib/focus-first-error";
import { useFieldErrors } from "@/lib/use-field-errors";
import { toFieldErrors } from "@/lib/validation";

function isStaleSelection(fields: FieldErrors | undefined): boolean {
  return fields?.date !== undefined || fields?.startMin !== undefined;
}

type Props = {
  meetingType: MeetingType;
  slot: SlotRange;
  onBooked: (booking: Booking) => void;
  onConflict: () => void;
  onClearSelection: () => void;
};

export function BookingForm({
  meetingType,
  slot,
  onBooked,
  onConflict,
  onClearSelection,
}: Props) {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [comment, setComment] = useState("");
  const { fieldErrors, setFieldErrors, clearField } = useFieldErrors();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const contactRef = useRef<HTMLInputElement>(null);
  const commentRef = useRef<HTMLTextAreaElement>(null);

  const focusFirstField = (errors: FieldErrors) => {
    focusFirstError(errors, [
      { field: "guestName", ref: nameRef },
      { field: "guestContact", ref: contactRef },
      { field: "comment", ref: commentRef },
    ]);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const parsed = createBookingSchema.safeParse({
      meetingTypeId: meetingType.id,
      date: slot.date,
      startMin: slot.startMin,
      guestName: name,
      guestContact: contact,
      comment,
    });

    if (!parsed.success) {
      const errors = toFieldErrors(parsed.error);
      setFieldErrors(errors);
      setFormError("Проверьте поля");
      focusFirstField(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const booking = await createBooking(parsed.data);
      onBooked(booking);
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === "SLOT_CONFLICT" || isStaleSelection(error.fields)) {
          onConflict();
        } else if (error.fields && Object.keys(error.fields).length > 0) {
          setFieldErrors(error.fields);
          setFormError(error.message);
          focusFirstField(error.fields);
        } else {
          setFormError(error.message);
        }
      } else {
        setFormError("Не удалось отправить данные. Попробуйте ещё раз.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="h-fit">
      <CardHeader>
        <CardTitle>Подтверждение</CardTitle>
        <CardDescription className="tabular-nums">
          {formatLongDate(slot.date)}, {formatSlotRange(slot)}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          {formError ? (
            <div
              role="alert"
              className="space-y-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              <p>{formError}</p>
              <Button
                type="submit"
                variant="outline"
                size="sm"
                disabled={submitting}
              >
                Повторить
              </Button>
            </div>
          ) : null}

          <Field label="Имя" htmlFor="guest-name" error={fieldErrors.guestName}>
            <Input
              id="guest-name"
              ref={nameRef}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                clearField("guestName");
              }}
              placeholder="Анна"
              autoComplete="name"
              required
              aria-invalid={Boolean(fieldErrors.guestName)}
              aria-describedby={
                fieldErrors.guestName ? "guest-name-error" : undefined
              }
            />
          </Field>

          <Field
            label="Контакт"
            htmlFor="guest-contact"
            error={fieldErrors.guestContact}
          >
            <Input
              id="guest-contact"
              ref={contactRef}
              value={contact}
              onChange={(event) => {
                setContact(event.target.value);
                clearField("guestContact");
              }}
              placeholder="anna@example.com или @anna"
              autoComplete="email"
              required
              aria-invalid={Boolean(fieldErrors.guestContact)}
              aria-describedby={
                fieldErrors.guestContact ? "guest-contact-error" : undefined
              }
            />
          </Field>

          <Field
            label="Комментарий"
            htmlFor="guest-comment"
            error={fieldErrors.comment}
          >
            <Textarea
              id="guest-comment"
              ref={commentRef}
              value={comment}
              onChange={(event) => {
                setComment(event.target.value);
                clearField("comment");
              }}
              placeholder="О чём хотите поговорить?"
              rows={3}
              aria-invalid={Boolean(fieldErrors.comment)}
              aria-describedby={
                fieldErrors.comment ? "guest-comment-error" : undefined
              }
            />
          </Field>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={submitting}>
              {submitting ? "Отправляем…" : "Подтвердить бронь"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={onClearSelection}
              disabled={submitting}
            >
              Выбрать другое время
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
