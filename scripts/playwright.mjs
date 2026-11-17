// Запуск Playwright с браузерами внутри проекта (node_modules), а не в общей папке пользователя:
// всё, что относится к проекту, — только в проекте. Аргументы передаются как есть.
import { spawnSync } from "node:child_process";

const result = spawnSync("npx", ["playwright", ...process.argv.slice(2)], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: "0" },
});
process.exit(result.status ?? 1);
