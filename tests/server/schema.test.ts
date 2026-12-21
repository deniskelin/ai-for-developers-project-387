import { describe, expect, it } from "vitest";
import type { ZodError } from "zod";
import {
  createBookingSchema,
  createMeetingTypeSchema,
} from "../../shared/schema";

function fieldMessage(error: ZodError, field: string): string | undefined {
  return error.issues.find((issue) => issue.path[0] === field)?.message;
}

describe("createMeetingTypeSchema", () => {
  it("тримит название и подставляет пустое описание", () => {
    const result = createMeetingTypeSchema.safeParse({
      title: "  Знакомство  ",
      durationMin: 30,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        title: "Знакомство",
        description: "",
        durationMin: 30,
      });
    }
  });

  it("сообщает о слишком длинном названии", () => {
    const result = createMeetingTypeSchema.safeParse({
      title: "а".repeat(101),
      durationMin: 30,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(fieldMessage(result.error, "title")).toBe(
        "Название не длиннее 100 символов",
      );
    }
  });

  it("сообщает о неверной длительности", () => {
    const result = createMeetingTypeSchema.safeParse({
      title: "Знакомство",
      durationMin: 20,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(fieldMessage(result.error, "durationMin")).toBe(
        "Длительность должна быть кратна 15 минутам",
      );
    }
  });
});

describe("createBookingSchema", () => {
  it("тримит гостя и подставляет комментарий", () => {
    const result = createBookingSchema.safeParse({
      meetingTypeId: 1,
      date: "2026-12-14",
      startMin: 840,
      guestName: "  Анна  ",
      guestContact: "  anna@example.com  ",
      extra: true,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        meetingTypeId: 1,
        date: "2026-12-14",
        startMin: 840,
        guestName: "Анна",
        guestContact: "anna@example.com",
        comment: "",
      });
    }
  });

  it("требует контакт", () => {
    const result = createBookingSchema.safeParse({
      meetingTypeId: 1,
      date: "2026-12-14",
      startMin: 840,
      guestName: "Анна",
      guestContact: "   ",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(fieldMessage(result.error, "guestContact")).toBe(
        "Укажите контакт",
      );
    }
  });

  it("проверяет календарную дату", () => {
    const result = createBookingSchema.safeParse({
      meetingTypeId: 1,
      date: "2026-02-30",
      startMin: 840,
      guestName: "Анна",
      guestContact: "anna@example.com",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(fieldMessage(result.error, "date")).toBe("Укажите дату");
    }
  });

  it("проверяет диапазон времени", () => {
    const result = createBookingSchema.safeParse({
      meetingTypeId: 1,
      date: "2026-12-14",
      startMin: 1500,
      guestName: "Анна",
      guestContact: "anna@example.com",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(fieldMessage(result.error, "startMin")).toBe("Некорректное время");
    }
  });
});
