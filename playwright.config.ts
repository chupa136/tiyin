// Браузерные тесты: «робот» проходит приложение как человек. Запуск и просмотр — см. e2e/README.md.
import { defineConfig, devices } from "@playwright/test";

const PORT = process.env.E2E_PORT ?? "3400";
// С окном браузера (npm run e2e:watch) — медленнее, чтобы успевать смотреть; SLOWMO=… — своё значение
const slowMo = Number(process.env.SLOWMO ?? (process.argv.includes("--headed") ? 500 : 0));

export default defineConfig({
  testDir: "./e2e",
  // Одна общая тестовая база: сценарии идут по очереди
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never", outputFolder: "e2e-report" }]],
  outputDir: "e2e-results",
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "ru-RU",
    timezoneId: "Asia/Bishkek",
    video: "on",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: { slowMo },
  },
  projects: [
    // Телефон: экран и поведение iPhone, движок Chromium (стабильно работает на Windows)
    { name: "телефон", use: { ...devices["iPhone 13"], browserName: "chromium" }, testIgnore: /admin.*\.spec/ },
    // Админка — сайт для компьютера
    { name: "компьютер", use: { ...devices["Desktop Chrome"] }, testMatch: /admin.*\.spec/ },
  ],
  webServer: {
    command: "node scripts/e2e-server.mjs",
    url: `http://localhost:${PORT}/login`,
    reuseExistingServer: false,
    timeout: 180_000,
    stdout: "pipe",
  },
});
