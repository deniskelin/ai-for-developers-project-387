import { z } from "zod";

export const meetingTypeSchema = z.object({
  id: z.number().int().positive(),
  title: z.string().min(1).max(100),
  description: z.string().max(1000),
  durationMin: z.number().int().min(15).max(120),
});

export type MeetingType = z.infer<typeof meetingTypeSchema>;

export const createMeetingTypeSchema = z.object({
  title: z
    .string({ error: "Укажите название" })
    .trim()
    .min(1, "Укажите название")
    .max(100, "Название не длиннее 100 символов"),
  description: z
    .string({ error: "Некорректное описание" })
    .trim()
    .max(1000, "Описание не длиннее 1000 символов")
    .default(""),
  durationMin: z
    .number({ error: "Некорректная длительность" })
    .int("Некорректная длительность")
    .min(15, "Минимум 15 минут")
    .max(120, "Максимум 120 минут")
    .multipleOf(15, "Длительность должна быть кратна 15 минутам"),
});

export type CreateMeetingTypeInput = z.infer<typeof createMeetingTypeSchema>;

export const createBookingSchema = z.object({
  meetingTypeId: z
    .number({ error: "Выберите тип встречи" })
    .int("Выберите тип встречи")
    .positive("Выберите тип встречи"),
  date: z.iso.date("Укажите дату"),
  startMin: z
    .number({ error: "Некорректное время" })
    .int("Некорректное время")
    .min(0, "Некорректное время")
    .max(1440, "Некорректное время"),
  guestName: z
    .string({ error: "Укажите имя" })
    .trim()
    .min(1, "Укажите имя")
    .max(100, "Имя не длиннее 100 символов"),
  guestContact: z
    .string({ error: "Укажите контакт" })
    .trim()
    .min(1, "Укажите контакт")
    .max(200, "Контакт не длиннее 200 символов"),
  comment: z
    .string({ error: "Некорректный комментарий" })
    .trim()
    .max(1000, "Комментарий не длиннее 1000 символов")
    .default(""),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;

export const slotSchema = z.object({
  startMin: z.number().int().min(0).max(1440),
  endMin: z.number().int().min(0).max(1440),
});

export type Slot = z.infer<typeof slotSchema>;

export type SlotRange = {
  date: string;
  startMin: number;
  endMin: number;
};

export const slotDaySchema = z.object({
  date: z.iso.date(),
  slots: z.array(slotSchema),
});

export type SlotDay = z.infer<typeof slotDaySchema>;

export const bookingStatusSchema = z.enum(["active", "cancelled"]);

export type BookingStatus = z.infer<typeof bookingStatusSchema>;

export const bookingSchema = z.object({
  id: z.number().int().positive(),
  meetingTypeId: z.number().int().positive(),
  meetingTypeTitle: z.string(),
  date: z.iso.date(),
  startMin: z.number().int().min(0).max(1440),
  endMin: z.number().int().min(0).max(1440),
  guestName: z.string(),
  guestContact: z.string(),
  comment: z.string(),
  status: bookingStatusSchema,
});

export type Booking = z.infer<typeof bookingSchema>;

export const errorCodeSchema = z.enum([
  "VALIDATION_ERROR",
  "BAD_REQUEST",
  "MEETING_TYPE_NOT_FOUND",
  "BOOKING_NOT_FOUND",
  "SLOT_CONFLICT",
  "NOT_FOUND",
  "INTERNAL_ERROR",
]);

export type ErrorCode = z.infer<typeof errorCodeSchema>;

export const fieldErrorsSchema = z.record(z.string(), z.string());

export type FieldErrors = z.infer<typeof fieldErrorsSchema>;

export const apiErrorResponseSchema = z.object({
  error: z.object({
    code: errorCodeSchema,
    message: z.string(),
    fields: fieldErrorsSchema.optional(),
  }),
});

export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;
