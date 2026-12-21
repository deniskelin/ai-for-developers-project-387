import { existsSync } from "node:fs";
import path from "node:path";
import express, { type ErrorRequestHandler, type Express } from "express";
import { createBookingSchema, createMeetingTypeSchema } from "../shared/schema";
import {
  cancelBooking,
  createBooking,
  listUpcomingBookings,
  validateBookingSlot,
} from "./bookings";
import type { Db } from "./db";
import {
  isRecord,
  parsePositiveId,
  sendError,
  sendValidationError,
} from "./http";
import {
  createMeetingType,
  getMeetingType,
  listMeetingTypes,
} from "./meeting-types";
import { getSlotsForType } from "./slots";

export type AppOptions = {
  now?: () => Date;
};

export function createApp(db: Db, options: AppOptions = {}): Express {
  const app = express();
  const now = options.now ?? (() => new Date());

  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/robots.txt", (_req, res) => {
    res
      .type("text/plain")
      .send(["User-agent: *", "Allow: /", "Disallow: /owner", ""].join("\n"));
  });

  app.get("/api/meeting-types", (_req, res) => {
    res.json(listMeetingTypes(db));
  });

  app.post("/api/meeting-types", (req, res) => {
    if (!isRecord(req.body)) {
      sendError(res, 400, "BAD_REQUEST", "Некорректное тело запроса");
      return;
    }

    const parsed = createMeetingTypeSchema.safeParse(req.body);

    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    res.status(201).json(createMeetingType(db, parsed.data));
  });

  app.get("/api/meeting-types/:id/slots", (req, res) => {
    const id = parsePositiveId(req.params.id);

    if (id === null) {
      sendError(
        res,
        400,
        "BAD_REQUEST",
        "Некорректный идентификатор типа встречи",
      );
      return;
    }

    const type = getMeetingType(db, id);

    if (!type) {
      sendError(res, 404, "MEETING_TYPE_NOT_FOUND", "Тип встречи не найден");
      return;
    }

    res.json(getSlotsForType(db, type.durationMin, now()));
  });

  app.post("/api/bookings", (req, res) => {
    if (!isRecord(req.body)) {
      sendError(res, 400, "BAD_REQUEST", "Некорректное тело запроса");
      return;
    }

    const parsed = createBookingSchema.safeParse(req.body);

    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const type = getMeetingType(db, parsed.data.meetingTypeId);

    if (!type) {
      sendError(res, 404, "MEETING_TYPE_NOT_FOUND", "Тип встречи не найден");
      return;
    }

    const fields = validateBookingSlot(parsed.data, type.durationMin, now());

    if (Object.keys(fields).length > 0) {
      sendError(res, 422, "VALIDATION_ERROR", "Проверьте поля", fields);
      return;
    }

    const booking = createBooking(db, parsed.data, type.durationMin);

    if (!booking) {
      sendError(
        res,
        409,
        "SLOT_CONFLICT",
        "Это время уже занято. Выберите другое.",
      );
      return;
    }

    res.status(201).json(booking);
  });

  app.get("/api/bookings", (_req, res) => {
    res.json(listUpcomingBookings(db, now()));
  });

  app.post("/api/bookings/:id/cancel", (req, res) => {
    const id = parsePositiveId(req.params.id);

    if (id === null) {
      sendError(res, 400, "BAD_REQUEST", "Некорректный идентификатор брони");
      return;
    }

    const booking = cancelBooking(db, id);

    if (!booking) {
      sendError(res, 404, "BOOKING_NOT_FOUND", "Бронь не найдена");
      return;
    }

    res.json(booking);
  });

  app.use("/api", (_req, res) => {
    sendError(res, 404, "NOT_FOUND", "Маршрут не найден");
  });

  const clientDir = path.resolve(import.meta.dirname, "../client");
  const hasClientBuild = existsSync(path.join(clientDir, "assets"));
  if (hasClientBuild) {
    app.use(express.static(clientDir));
    app.get(/.*/, (_req, res) => {
      res.sendFile("index.html", { root: clientDir });
    });
  }

  const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof SyntaxError) {
      sendError(res, 400, "BAD_REQUEST", "Некорректный JSON");
      return;
    }

    console.error(error);
    sendError(res, 500, "INTERNAL_ERROR", "Внутренняя ошибка сервера");
  };

  app.use(errorHandler);

  return app;
}
