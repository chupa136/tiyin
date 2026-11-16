// Запуск vitest с нормализованной буквой диска.
// Windows: если папка открыта как «c:\...», vitest грузит себя дважды (разный регистр пути)
// и падает с «Cannot read properties of undefined (reading 'config')».
import { spawnSync } from "node:child_process";

const cwd = process.cwd().replace(/^[a-z]:/, (d) => d.toUpperCase());
const result = spawnSync("npx", ["vitest", "run", ...process.argv.slice(2)], {
  cwd,
  stdio: "inherit",
  shell: true,
});
process.exit(result.status ?? 1);
