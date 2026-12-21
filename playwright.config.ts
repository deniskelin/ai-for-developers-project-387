import { defineConfig, devices } from "@playwright/test";

/**
 * Порт не фиксирован: по умолчанию случайный из 4000–4999, чтобы прогон не
 * упирался в занятый порт. `E2E_PORT` переопределяет выбор.
 */
function pickPort(): number {
  const fromEnv = process.env.E2E_PORT;

  if (fromEnv) {
    return Number(fromEnv);
  }

  const port = 4_000 + Math.floor(Math.random() * 1_000);

  // Воркеры наследуют окружение раннера, поэтому порт один на весь прогон.
  process.env.E2E_PORT = String(port);

  return port;
}

const PORT = pickPort();
const BASE_URL = `http://127.0.0.1:${PORT}`;
const trace =
  process.env.PLAYWRIGHT_TRACE === "on" ? "on" : "on-first-retry";

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: "test-results",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: BASE_URL,
    locale: "ru-RU",
    timezoneId: "Europe/Moscow",
    trace,
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "node dist/server/index.js",
    url: `${BASE_URL}/health`,
    env: { PORT: String(PORT), DB_PATH: ":memory:" },
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
