import type { FieldErrors } from "@shared/schema";
import type { RefObject } from "react";

type FocusTarget = {
  field: string;
  ref: RefObject<HTMLElement | null>;
};

export function focusFirstError(
  errors: FieldErrors,
  targets: FocusTarget[],
): void {
  const target = targets.find(({ field }) => errors[field] !== undefined);
  target?.ref.current?.focus();
}
