export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "theme";

const DARK_QUERY = "(prefers-color-scheme: dark)";

export function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

export function readStoredTheme(): Theme | null {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function systemTheme(): Theme {
  if (typeof window.matchMedia !== "function") {
    return "light";
  }

  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

export function resolveTheme(): Theme {
  return readStoredTheme() ?? systemTheme();
}

export function applyTheme(theme: Theme, root?: HTMLElement): void {
  const target = root ?? document.documentElement;
  target.classList.toggle("dark", theme === "dark");
  target.style.colorScheme = theme;
}

export function saveTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Приватный режим может запрещать запись — тема применится, но не запомнится.
  }

  applyTheme(theme);
}

/** Системная тема меняется на лету, пока гость не выбрал тему вручную. */
export function subscribeToSystemTheme(
  listener: (theme: Theme) => void,
): () => void {
  if (typeof window.matchMedia !== "function") {
    return () => {};
  }

  const media = window.matchMedia(DARK_QUERY);
  const onChange = (event: MediaQueryListEvent) => {
    listener(event.matches ? "dark" : "light");
  };

  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}
