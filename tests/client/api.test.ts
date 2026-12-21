import type { Booking, CreateBookingInput, MeetingType } from "@shared/schema";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  cancelBooking,
  createBooking,
  fetchBookings,
  fetchMeetingTypes,
  fetchSlots,
} from "@/lib/api";
import { jsonResponse } from "./helpers";

const origin = window.location.origin;

function bookingInput(): CreateBookingInput {
  return {
    meetingTypeId: 1,
    date: "2026-12-14",
    startMin: 600,
    guestName: "Анна",
    guestContact: "anna@example.com",
    comment: "",
  };
}

const meetingType: MeetingType = {
  id: 1,
  title: "Знакомство",
  description: "Короткий созвон",
  durationMin: 30,
};

const booking: Booking = {
  id: 7,
  meetingTypeId: 1,
  meetingTypeTitle: meetingType.title,
  date: "2026-12-14",
  startMin: 600,
  endMin: 630,
  guestName: "Анна",
  guestContact: "anna@example.com",
  comment: "",
  status: "active",
};

/** Подмена остаётся на границе fetch: SDK обязан обращаться к нему с Request. */
function stubFetch(
  handler: (request: Request) => Response | Promise<Response>,
) {
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL): Promise<Response> => {
      if (!(input instanceof Request)) {
        throw new Error(
          "Сгенерированный клиент должен вызывать fetch с Request",
        );
      }

      return handler(input);
    },
  );

  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("клиент API", () => {
  it("получает типы встреч с текущего origin", async () => {
    const fetchMock = stubFetch((request) => {
      expect(new URL(request.url)).toEqual(
        new URL("/api/meeting-types", origin),
      );
      expect(request.method).toBe("GET");

      return jsonResponse([meetingType]);
    });

    await expect(fetchMeetingTypes()).resolves.toEqual([meetingType]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("запрашивает слоты по идентификатору типа", async () => {
    stubFetch((request) => {
      expect(new URL(request.url).pathname).toBe("/api/meeting-types/3/slots");

      return jsonResponse([
        { date: "2026-12-14", slots: [{ startMin: 600, endMin: 630 }] },
      ]);
    });

    await expect(fetchSlots(3)).resolves.toEqual([
      { date: "2026-12-14", slots: [{ startMin: 600, endMin: 630 }] },
    ]);
  });

  it("отправляет бронь JSON-телом", async () => {
    const input = bookingInput();

    stubFetch(async (request) => {
      expect(new URL(request.url).pathname).toBe("/api/bookings");
      expect(request.method).toBe("POST");
      expect(request.headers.get("Content-Type")).toBe("application/json");
      await expect(request.json()).resolves.toEqual(input);

      return jsonResponse(booking, 201);
    });

    await expect(createBooking(input)).resolves.toEqual(booking);
  });

  it("отменяет бронь по идентификатору", async () => {
    stubFetch((request) => {
      expect(new URL(request.url).pathname).toBe("/api/bookings/7/cancel");
      expect(request.method).toBe("POST");

      return jsonResponse({ ...booking, status: "cancelled" });
    });

    await expect(cancelBooking(7)).resolves.toMatchObject({
      id: 7,
      status: "cancelled",
    });
  });

  it("возвращает список предстоящих встреч", async () => {
    stubFetch((request) => {
      expect(new URL(request.url).pathname).toBe("/api/bookings");
      expect(request.method).toBe("GET");

      return jsonResponse([booking]);
    });

    await expect(fetchBookings()).resolves.toEqual([booking]);
  });
});

describe("ошибки API", () => {
  it("сохраняет статус, код и сообщение конфликта", async () => {
    stubFetch(() =>
      jsonResponse(
        {
          error: {
            code: "SLOT_CONFLICT",
            message: "Это время уже занято",
          },
        },
        409,
      ),
    );

    const error = await fetchBookings().catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      name: "ApiError",
      status: 409,
      code: "SLOT_CONFLICT",
      message: "Это время уже занято",
      fields: undefined,
    });
  });

  it("сохраняет поля ошибки валидации", async () => {
    const input = bookingInput();

    stubFetch(() =>
      jsonResponse(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Дата вне окна бронирования",
            fields: { date: "Дата вне окна бронирования" },
          },
        },
        422,
      ),
    );

    const error = await createBooking(input).catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Дата вне окна бронирования",
      fields: { date: "Дата вне окна бронирования" },
    });
  });

  it("превращает сетевой сбой в ApiError без статуса", async () => {
    stubFetch(() => {
      throw new TypeError("Failed to fetch");
    });

    const error = await fetchMeetingTypes().catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 0,
      code: "NETWORK_ERROR",
      message: "Не удалось связаться с сервером",
    });
  });
});
