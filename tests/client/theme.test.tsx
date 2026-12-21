import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  applyTheme,
  isTheme,
  readStoredTheme,
  resolveTheme,
  saveTheme,
  THEME_STORAGE_KEY,
} from "@/lib/theme";

function stubMatchMedia(matches: boolean) {
  const listeners = new Set<(event: MediaQueryListEvent) => void>();

  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: (_type: string, listener: () => void) => {
        listeners.add(listener as (event: MediaQueryListEvent) => void);
      },
      removeEventListener: (_type: string, listener: () => void) => {
        listeners.delete(listener as (event: MediaQueryListEvent) => void);
      },
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })),
  );

  return listeners;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  document.documentElement.className = "";
  document.documentElement.style.colorScheme = "";
});

describe("тема оформления", () => {
  it("по умолчанию берёт системную тёмную тему", () => {
    stubMatchMedia(true);

    expect(readStoredTheme()).toBeNull();
    expect(resolveTheme()).toBe("dark");
  });

  it("ручной выбор перекрывает системную тему и сохраняется", () => {
    stubMatchMedia(true);

    saveTheme("light");

    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(resolveTheme()).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");

    saveTheme("dark");

    expect(resolveTheme()).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("игнорирует неизвестное значение в localStorage", () => {
    stubMatchMedia(false);
    window.localStorage.setItem(THEME_STORAGE_KEY, "sepia");

    expect(isTheme("sepia")).toBe(false);
    expect(readStoredTheme()).toBeNull();
    expect(resolveTheme()).toBe("light");
  });

  it("применяет класс dark на корне документа", () => {
    applyTheme("dark");

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });
});

describe("переключатель темы", () => {
  it("переключает тему и запоминает выбор", async () => {
    stubMatchMedia(false);
    const user = userEvent.setup();

    render(<ThemeToggle />);

    const button = screen.getByRole("button", { name: "Тёмная тема" });
    expect(button).toHaveAttribute("aria-pressed", "false");

    await user.click(button);

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(
      screen.getByRole("button", { name: "Светлая тема" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("после перезагрузки восстанавливает сохранённую тему", () => {
    stubMatchMedia(false);
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");

    render(<ThemeToggle />);

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(
      screen.getByRole("button", { name: "Светлая тема" }),
    ).toHaveAttribute("aria-pressed", "true");
  });
});
