// Таблица «ключ · русский · кыргызча · English» для проверки перевода (TZ 12б).
// Запуск: npx tsx scripts/translation-table.ts > docs/translation-ky.md
import { en } from "../src/i18n/en";
import { ky } from "../src/i18n/ky";
import { ru } from "../src/i18n/ru";

// Места, в которых Claude не уверен, — проверить в первую очередь
const DOUBT: Record<string, string> = {
  "org.switchTitle": "«Точка» переведена как «Филиал». Может, лучше «Түйүн» или оставить «Точка»?",
  "nav.myReports": "Подпись в нижнем меню, должна быть короткой",
  "nav.settings": "«Ещё» → «Дагы» — понятно ли в меню?",
  "nav.quick": "«Быстрые» → «Тез» — понятно ли?",
  "roles.MANAGER": "«Управляющий» → «Башкаруучу»",
  "payroll.title": "«Зарплата» → «Айлык» (исправил пользователь 2026-11-18)",
  "payroll.revenue": "«Выручка» → «Түшкөн акча»",
  "payroll.partMonth": "«Оклад» оставлен как есть",
  "payroll.shifts": "«Смена» оставлена как есть",
  "payroll.percentShort": "Порядок слов: «өз кардарларынан 40 %»",
  "admin.nav.feedback": "«Отзывы» → «Пикирлер»",
  "subscription.soon": "«Подписка» → «Жазылуу»",
  "cash.title": "«Сверка наличных»",
  "admin.page": "«Стр. 2 из 10»",
  "team.confirmDeactivate": "Имя без падежного окончания: «Азамат: филиалдан чыгарасызбы?»",
};

// Пример для текста с подстановкой: значение по имени параметра (n — число, name — имя и т.д.)
const EXAMPLE: Record<string, unknown> = {
  name: "Азамат", who: "Азамат", by: "Тимур", from: "Тимур", org: "Центр", role: "Мастер", title: "Собрание",
  until: "20 ноября", d: "20 ноября", what: "Центр", login: "azamat", roles: "мастера", s: "500 сом",
  amount: "500 сом", p: 40, on: true, to: "Управляющий",
};
const sample = (fn: (...a: unknown[]) => unknown): string => {
  const params = /^\(?([^)=]*)\)?\s*=>/.exec(fn.toString())?.[1] ?? "";
  const args = params
    .split(",")
    .map((x) => x.trim().split(":")[0]!.trim())
    .filter(Boolean)
    .map((x) => (x in EXAMPLE ? EXAMPLE[x] : 5));
  try {
    return String(fn(...args));
  } catch {
    return "(функция)";
  }
};

function show(v: unknown): string {
  if (typeof v === "function") return `ƒ ${sample(v as (...a: unknown[]) => unknown)}`;
  if (Array.isArray(v)) return v.map((x, i) => `${i + 1}) ${x}`).join("<br>");
  return String(v);
}

const rows: string[] = [];
function walk(a: Record<string, unknown>, b: Record<string, unknown>, c: Record<string, unknown>, prefix: string) {
  for (const key of Object.keys(a)) {
    const path = prefix ? `${prefix}.${key}` : key;
    const x = a[key];
    if (x && typeof x === "object" && !Array.isArray(x)) {
      walk(x as Record<string, unknown>, b[key] as Record<string, unknown>, c[key] as Record<string, unknown>, path);
      continue;
    }
    const cell = (v: unknown) => show(v).replace(/\|/g, "\|").replace(/\n/g, " ");
    const doubt = path in DOUBT ? `⚠️ ${DOUBT[path]}` : "";
    rows.push(`| \`${path}\` | ${cell(x)} | ${cell(b[key])} | ${cell(c[key])} | ${doubt} |`);
  }
}
walk(ru, ky, en, "");

console.log(`# Проверка перевода: кыргызча (и English)

Сгенерировано из \`src/i18n/*.ts\` командой \`npx tsx scripts/translation-table.ts > docs/translation-ky.md\`.
Править перевод — в \`src/i18n/ky.ts\` (или скажите Claude, что заменить), потом пересоздать таблицу.

- **⚠️** — места, в которых Claude не уверен: проверить в первую очередь.
- **ƒ** — текст с подстановкой (число, имя, сумма); показан пример.
- Строки iPhone-инструкции на кыргызском называют кнопки iOS по-русски: кыргызского интерфейса у iPhone нет.
- Суммы: «сом» в русском и кыргызском, «som» в английском (src/lib/money.ts).

| Ключ | Русский | Кыргызча | English | Заметка |
|---|---|---|---|---|
${rows.join("\n")}
`);
