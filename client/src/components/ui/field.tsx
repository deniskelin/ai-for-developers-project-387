import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = {
  label: string;
  htmlFor: string;
  error?: string;
  className?: string;
  children: ReactNode;
};

export function Field({ label, htmlFor, error, className, children }: Props) {
  return (
    <div className={cn("space-y-1.5 text-sm", className)}>
      <label htmlFor={htmlFor} className="block font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <span
          id={`${htmlFor}-error`}
          className="block text-xs text-destructive"
        >
          {error}
        </span>
      ) : null}
    </div>
  );
}
