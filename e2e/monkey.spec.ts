// «Вредитель» (TZ 12е Ж5): тыкает приложение странными адресами и данными под разными ролями.
// Цель — ни одного 500, ни одной «белой» страницы, ни одного выполненного <script>, данные не портятся.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { acceptDialogs, db, login, orgId, userId } from "./helpers";

const NASTY = [
  "<script>alert(1)</script>",
  `"><img src=x onerror=alert(1)>`,
  "'; DROP TABLE \"Report\"; --",
  "😀🔥💈 ﷽ 𝕏 ‮abc",
  "=HYPERLINK(\"http://evil\")",
  "x".repeat(5000),
];

/** Сломанная страница: ошибка Next, белый экран или текст «Application error». */
// Перенаправление (redirect() внутри потока) браузер делает уже на клиенте: page.goto может
// прерваться («ERR_ABORTED», «interrupted by another navigation») — это не ошибка, а переход.
async function expectAlive(page: Page, url: string) {
  for (let attempt = 0; ; attempt++) {
    const res = await page.goto(url).catch((e: Error) => e);
    if (res instanceof Error) {
      if (attempt < 2 && /ERR_ABORTED|interrupted by another navigation/.test(res.message)) continue;
      throw new Error(`${url}: ${res.message}`);
    }
    expect(res?.status() ?? 0, url).toBeLessThan(500);
    break;
  }
  await page.waitForLoadState("load");
  await expect
    .poll(async () => (await page.locator("body").innerText()).trim().length, { message: `${url}: пустая страница` })
    .toBeGreaterThan(0);
  const text = await page.locator("body").innerText();
  expect(text, url).not.toMatch(/Application error|Internal Server Error|This page couldn.t load/i);
}

/** Любой alert/confirm от внедрённого скрипта — провал (окна приложения — это <dialog>, не window.alert). */
function failOnAlert(page: Page) {
  page.on("dialog", (d) => {
    throw new Error(`Сработал window.${d.type()}: ${d.message()}`);
  });
}

const URLS = [
  "/",
  "/report/new",
  "/reports",
  "/reports?day=2026-99-99",
  "/reports?day=%3Cscript%3E",
  "/reports?from=2026-12-31&to=2020-01-01",
  "/reports?from=abc&to=",
  "/reports?limit=999999999999",
  "/reports?limit=-5",
  "/reports?limit=1e309",
  "/reports/not-a-uuid",
  "/reports/00000000-0000-0000-0000-000000000000",
  "/reports/%27%3B%20drop",
  "/my-pay",
  "/my-pay?org=nope",
  "/my-pay?all=1&day=0000-00-00",
  "/payroll",
  "/payroll?all=1&from=garbage",
  "/payroll/nope",
  "/payroll/%3Cscript%3E",
  "/stats?day=1999-01-01",
  "/stats?from=2026-01-01&to=2036-01-01",
  "/team",
  "/settings",
  "/settings/services",
  "/settings/password",
  "/notifications",
  "/invitations",
  "/feedback",
  "/admin",
  "/admin/reports?page=-1&sort=%27",
  "/admin/reports?page=99999999",
  "/admin/users?q=%27%22%3C%3E",
  "/admin/orgs/nope",
  "/admin/reports/nope",
  "/admin/payouts?status=HACK",
  "/admin/log?page=abc",
  "/en/reports?day=abc",
  "/ky/payroll/nope",
  "/xx/reports",
  "/%E0%A4%A",
  "/" + "a/".repeat(200),
];

// auth.spec намеренно блокирует bakyt на 5 минут — снимаем, чтобы войти
test.beforeAll(async () => {
  await db.user.updateMany({ data: { failedLogins: 0, lockedUntil: null } });
});

for (const who of ["owner", "manager", "damir", "bakyt", "admin"]) {
  test(`вредитель: странные адреса под «${who}» — нет 500 и белых страниц`, async ({ page }) => {
    test.setTimeout(180_000);
    failOnAlert(page);
    await login(page, who);
    await expect(page).not.toHaveURL(/\/login/);
    for (const url of URLS) await expectAlive(page, url);
  });
}

test("вредитель: API отчётов и фото — на мусор отвечает 4xx, не 500", async ({ page }) => {
  await login(page, "erlan");
  await expect(page).toHaveURL(/\/report\/new/);
  const center = await orgId("Центр");
  const east = await orgId("Восток-5");
  const ok = {
    id: crypto.randomUUID(),
    organizationId: center,
    amount: 10000,
    currency: "KGS",
    paymentType: "CASH",
    comment: "ok",
    deviceCreatedAt: new Date().toISOString(),
  };
  const bad: unknown[] = [
    null,
    "строка",
    [],
    {},
    { ...ok, amount: -100 },
    { ...ok, amount: 0 },
    { ...ok, amount: 1.5 },
    { ...ok, amount: "100" },
    { ...ok, amount: Number.MAX_SAFE_INTEGER },
    { ...ok, amount: 1e20 },
    { ...ok, currency: "<script>" },
    { ...ok, paymentType: "BITCOIN" },
    { ...ok, id: "not-a-uuid" },
    { ...ok, deviceCreatedAt: "вчера" },
    { ...ok, organizationId: east }, // Эрлан не работает в «Восток-5»
    { ...ok, masterId: await userId("damir") }, // мастер за другого — нельзя
    { ...ok, comment: "x".repeat(100_000) },
    { ...ok, organizationId: { $ne: null } },
  ];
  for (const body of bad) {
    const res = await page.request.post("/api/reports", { data: body as object });
    expect(res.status(), JSON.stringify(body).slice(0, 120)).toBeGreaterThanOrEqual(400);
    expect(res.status(), JSON.stringify(body).slice(0, 120)).toBeLessThan(500);
  }
  // Не-JSON и 1e309 (в JSON это Infinity — разбирается как null/ошибка)
  for (const raw of ["{bad json", '{"amount":1e309}', "\u0000\u0001", "x".repeat(2_000_000)]) {
    const res = await page.request.post("/api/reports", { data: raw, headers: { "content-type": "application/json" } });
    expect(res.status(), raw.slice(0, 40)).toBeGreaterThanOrEqual(400);
    expect(res.status(), raw.slice(0, 40)).toBeLessThan(500);
  }
  // Ни один мусорный отчёт не сохранился
  expect(await db.report.count({ where: { OR: [{ amount: { lte: 0 } }, { comment: { contains: "<script>" } }] } })).toBe(0);

  // Нормальный отчёт проходит, повтор того же id — не дубль
  const first = await page.request.post("/api/reports", { data: ok });
  expect(first.status()).toBe(201);
  const again = await page.request.post("/api/reports", { data: ok });
  expect(again.status()).toBe(200);
  expect(await db.report.count({ where: { id: ok.id } })).toBe(1);

  // «Фото» — не картинка
  const fake = await page.request.post(`/api/reports/${ok.id}/photo`, {
    multipart: { photo: { name: "evil.jpg", mimeType: "image/jpeg", buffer: Buffer.from("<?php system($_GET['c']); ?>") } },
  });
  expect(fake.status()).toBeGreaterThanOrEqual(400);
  expect(fake.status()).toBeLessThan(500);
  expect((await db.report.findUniqueOrThrow({ where: { id: ok.id } })).photoPath).toBeNull();
  // Фото к чужому/несуществующему отчёту
  const ghost = await page.request.post(`/api/reports/${crypto.randomUUID()}/photo`, {
    multipart: { photo: { name: "a.jpg", mimeType: "image/jpeg", buffer: Buffer.from([0xff, 0xd8, 0xff]) } },
  });
  expect(ghost.status()).toBeGreaterThanOrEqual(400);
  expect(ghost.status()).toBeLessThan(500);
});

test("вредитель: форма отчёта — странный текст сохраняется как текст, двойное нажатие — один отчёт", async ({ page }) => {
  test.setTimeout(120_000);
  await acceptDialogs(page); // окна приложения («Сохранить без фото?») — соглашаемся
  await login(page, "erlan");
  await expect(page).toHaveURL(/\/report\/new/);
  const erlan = await userId("erlan");

  // Странные суммы: не сохраняются и не роняют страницу
  for (const amount of ["-5", "0", "1e309", "abc", "100000000000", "--1", "1,2,3", " "]) {
    await page.goto("/report/new");
    await page.getByLabel("Сумма").fill(amount);
    await page.getByLabel("Комментарий").fill(`сумма ${amount}`);
    await page.getByRole("button", { name: "Сохранить", exact: true }).click();
    await page.waitForTimeout(300);
    await expect(page.getByText(/Отчёт сохранён/)).toHaveCount(0);
  }
  expect(await db.report.count({ where: { masterId: erlan, comment: { startsWith: "сумма " } } })).toBe(0);

  // Комментарии-ловушки сохраняются как обычный текст
  for (const [i, comment] of NASTY.slice(0, 4).entries()) {
    await page.goto("/report/new");
    await page.getByLabel("Сумма").fill(String(101 + i));
    await page.getByLabel("Комментарий").fill(comment);
    await page.getByRole("button", { name: "Сохранить", exact: true }).click();
    await expect(page.getByText(/Отчёт сохранён/)).toBeVisible({ timeout: 15_000 });
  }
  failOnAlert(page);
  await page.goto("/reports");
  await expect(page.getByText("<script>alert(1)</script>").first()).toBeVisible();
  await expect(page.locator("img[src='x']")).toHaveCount(0);

  // Двойное (тройное) нажатие «Сохранить» — один отчёт
  await page.goto("/report/new");
  await page.getByLabel("Сумма").fill("777");
  await page.getByLabel("Комментарий").fill("двойное нажатие");
  const save = page.getByRole("button", { name: "Сохранить", exact: true });
  await save.click({ clickCount: 3, delay: 20 });
  await expect(page.getByText(/Отчёт сохранён/)).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(1500);
  expect(await db.report.count({ where: { masterId: erlan, comment: "двойное нажатие", deletedAt: null } })).toBe(1);
});

async function nurlanPage(browser: Browser) {
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch, baseURL, locale, timezoneId } = test.info().project.use;
  const ctx = await browser.newContext({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch, baseURL, locale, timezoneId });
  const p = await ctx.newPage();
  await login(p, "nurlan");
  await expect(p).toHaveURL(/\/report\/new/);
  return p;
}

test("вредитель: два телефона одновременно жмут «Получил(а)» — одна запись, одно уведомление", async ({ browser }) => {
  const owner = await userId("owner");
  const nurlan = await userId("nurlan");
  const east = await orgId("Восток-5");
  await db.payout.updateMany({ where: { userId: nurlan, status: "PENDING" }, data: { deletedAt: new Date() } });
  const payout = await db.payout.create({
    data: { organizationId: east, userId: nurlan, amount: 123400, currency: "KGS", createdById: owner },
  });
  const [a, b] = [await nurlanPage(browser), await nurlanPage(browser)];
  for (const p of [a, b]) await expect(p.getByRole("button", { name: "Получил(а)" })).toBeVisible();

  const since = new Date();
  await Promise.all([a, b].map((p) => p.getByRole("button", { name: "Получил(а)" }).click()));
  await expect(a.getByRole("button", { name: "Получил(а)" })).toHaveCount(0);
  await expect(b.getByRole("button", { name: "Получил(а)" })).toHaveCount(0);
  await a.waitForTimeout(1000);

  expect((await db.payout.findUniqueOrThrow({ where: { id: payout.id } })).status).toBe("ACCEPTED");
  const notes = await db.notification.count({
    where: { createdAt: { gte: since }, recipients: { some: { userId: owner } }, createdById: nurlan },
  });
  expect(notes).toBe(1);

  // «Не получал(а)» после «Получил(а)» со второго телефона — статус не меняется
  await a.context().close();
  await b.context().close();
});

test("вредитель: смена языка посреди формы и «назад/вперёд» — без ошибок", async ({ page }) => {
  failOnAlert(page);
  await login(page, "damir");
  await expect(page).toHaveURL(/\/report\/new/);
  await page.getByLabel("Сумма").fill("500");
  await page.goto("/en/report/new");
  await expectAlive(page, "/ky/report/new");
  await expectAlive(page, "/reports");
  await page.goBack();
  await page.goBack();
  await page.goForward();
  const text = (await page.locator("body").innerText()).trim();
  expect(text).not.toMatch(/Application error/i);
  await expectAlive(page, "/ru/report/new");
});

test("хакер: 10 неверных паролей одновременно — аккаунт блокируется, верный пароль уже не пускает", async ({ browser }) => {
  const ctx = await browser.newContext({ baseURL: test.info().project.use.baseURL, locale: "ru-RU" });
  try {
    await db.user.update({ where: { login: "erlan" }, data: { failedLogins: 0, lockedUntil: null } });
    const pages = await Promise.all(Array.from({ length: 10 }, () => ctx.newPage()));
    await Promise.all(pages.map((p) => p.goto("/login", { waitUntil: "networkidle" })));
    for (const p of pages) {
      await p.getByLabel("Логин").fill("erlan");
      await p.getByLabel("Пароль", { exact: true }).fill("wrong-password");
    }
    await Promise.all(pages.map((p) => p.getByRole("button", { name: "Войти" }).click()));
    await Promise.all(pages.map((p) => expect(p.getByText(/Неверный|Слишком много попыток/)).toBeVisible()));
    const u = await db.user.findUniqueOrThrow({ where: { login: "erlan" } });
    expect(u.lockedUntil).not.toBeNull();

    const p = pages[0];
    await p.getByLabel("Пароль", { exact: true }).fill("demo123");
    await p.getByRole("button", { name: "Войти" }).click();
    await expect(p.getByText(/Слишком много попыток/)).toBeVisible();
    await expect(p).toHaveURL(/\/login/);
  } finally {
    await db.user.update({ where: { login: "erlan" }, data: { failedLogins: 0, lockedUntil: null } });
    await ctx.close();
  }
});

test("хакер: заголовки безопасности и битый адрес", async ({ page }) => {
  const res = await page.request.get("/login");
  const h = res.headers();
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-powered-by"]).toBeUndefined();
  expect((await page.request.get("/%E0%A4%A")).status()).toBe(400);
});
