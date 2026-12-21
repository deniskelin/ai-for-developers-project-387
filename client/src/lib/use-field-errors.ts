import type { FieldErrors } from "@shared/schema";
import { useCallback, useState } from "react";

export function useFieldErrors() {
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const clearField = useCallback((field: string) => {
    setFieldErrors((current) => {
      if (current[field] === undefined) {
        return current;
      }

      const next = { ...current };
      delete next[field];
      return next;
    });
  }, []);

  return { fieldErrors, setFieldErrors, clearField };
}
