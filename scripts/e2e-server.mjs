// Сервер для браузерных тестов (Playwright): отдельная база barber_kassa_e2e, каждый запуск — с нуля.
// Демо-база barber_kassa не трогается. Нужна готовая сборка (npm run e2e делает её сам).
import { execSync, spawn } from "node:child_process";

const DB = "barber_kassa_e2e";
const PORT = process.env.E2E_PORT ?? "3400";
const url = `postgresql://barber:barber_local_dev@localhost:5433/${DB}?schema=public`;
const env = { ...process.env, DATABASE_URL: url, NODE_ENV: "development" };

const run = (cmd) => execSync(cmd, { stdio: "inherit", env });

// База в том же контейнере Postgres; создаём, если её ещё нет
try {
  const exists = execSync(`docker exec barber-kassa-db psql -U barber -d postgres -tc "SELECT 1 FROM pg_database WHERE datname='${DB}'"`, {
    encoding: "utf8",
  }).trim();
  if (!exists) execSync(`docker exec barber-kassa-db createdb -U barber ${DB}`, { stdio: "inherit" });
} catch (e) {
  console.error("Не удалось подключиться к Postgres в Docker. Запустите Docker Desktop и `npm run db:up`.");
  throw e;
}

run("npx prisma migrate deploy");
run("npx tsx prisma/seed.ts");

// Рабочая сборка, как у людей; http-cookie разрешены — тесты идут по http://localhost
const server = spawn("npx", ["next", "start", "-p", PORT], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, DATABASE_URL: url, NODE_ENV: "production", ALLOW_HTTP_COOKIE: "1", LOGIN_IP_MAX: "100000" },
});
const stop = () => server.kill();
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
process.on("exit", stop);
