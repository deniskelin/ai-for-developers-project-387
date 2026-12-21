import type { FieldErrors } from "@shared/schema";
import type { ZodError } from "zod";

export function toFieldErrors(error: ZodError): FieldErrors {
  const fields: FieldErrors = {};

  for (const issue of error.issues) {
    const key = issue.path[0];

    if (typeof key === "string" && fields[key] === undefined) {
      fields[key] = issue.message;
    }
  }

  return fields;
}
