import type { Response } from "express";
import type { ZodError } from "zod";
import type { ErrorCode, FieldErrors } from "../shared/schema";

export function sendError(
  res: Response,
  status: number,
  code: ErrorCode,
  message: string,
  fields?: FieldErrors,
): void {
  res.status(status).json({
    error: {
      code,
      message,
      ...(fields ? { fields } : {}),
    },
  });
}

export function sendValidationError(res: Response, error: ZodError): void {
  const fields: FieldErrors = {};

  for (const issue of error.issues) {
    const key = issue.path[0];

    if (typeof key === "string" && fields[key] === undefined) {
      fields[key] = issue.message;
    }
  }

  if (Object.keys(fields).length === 0) {
    sendError(res, 400, "BAD_REQUEST", "Некорректное тело запроса");
    return;
  }

  sendError(res, 422, "VALIDATION_ERROR", "Проверьте поля", fields);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parsePositiveId(value: string | undefined): number | null {
  if (!value || !/^[1-9]\d*$/.test(value)) {
    return null;
  }

  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}
