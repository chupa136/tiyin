// Тестовые данные. Запуск: npm run db:seed (очищает БД и создаёт заново).
// ТОЛЬКО для локальной разработки.
import { randomUUID } from "node:crypto";
import { PrismaClient, type Role } from "@prisma/client";
import { hashPassword } from "../src/lib/password";
import { businessDayOf, dayToDbDate } from "../src/lib/dates";
import { TIMEZONE_OFFSET_MINUTES } from "../src/config/app";

const db = new PrismaClient();
const PASSWORD = "demo123";

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Сид нельзя запускать в проде");

  // Очистка в порядке зависимостей
  await db.feedback.deleteMany();
  await db.payout.deleteMany();
  await db.notificationRecipient.deleteMany();
  await db.notification.deleteMany();
  await db.payRate.deleteMany();
  await db.cashCount.deleteMany();
  await db.servicePrice.deleteMany();
  await db.adminLog.deleteMany();
  await db.reportRevision.deleteMany();
  await db.report.deleteMany();
  await db.invitation.deleteMany();
  await db.membership.deleteMany();
  await db.organization.deleteMany();
  await db.business.deleteMany();
  await db.session.deleteMany();
  await db.user.deleteMany();

  for (const [i, code] of ["QR", "CASH", "CARD"].entries()) {
    await db.paymentType.upsert({
      where: { code },
      update: { sortOrder: i, active: code !== "CARD" },
      create: { code, sortOrder: i, active: code !== "CARD" },
    });
  }

  const passwordHash = await hashPassword(PASSWORD);
  const user = (login: string, name: string, isAdmin = false) =>
    db.user.create({ data: { login, name, passwordHash, isAdmin } });

  const admin = await user("admin", "Админ", true);
  const owner = await user("owner", "Тимур");
  const manager = await user("manager", "Айбек");
  const damir = await user("damir", "Дамир");
  const erlan = await user("erlan", "Эрлан");
  const nurlan = await user("nurlan", "Нурлан");
  const bakyt = await user("bakyt", "Бакыт"); // без точки, с приглашением

  const business = await db.business.create({
    data: { name: "Барбершоп Тимура", ownerId: owner.id },
  });
  const center = await db.organization.create({
    data: { businessId: business.id, name: "Центр", address: "ул. Киевская, 100" },
  });
  const vostok = await db.organization.create({
    data: { businessId: business.id, name: "Восток-5", address: "мкр. Восток-5, 12" },
  });

  const member = (userId: string, organizationId: string, role: Role) =>
    db.membership.create({ data: { userId, organizationId, role } });
  await member(owner.id, center.id, "OWNER");
  await member(owner.id, vostok.id, "OWNER");
  await member(manager.id, center.id, "MANAGER");
  await member(damir.id, center.id, "MASTER");
  await member(damir.id, vostok.id, "MASTER"); // Дамир в двух точках — видно переключатель
  await member(erlan.id, center.id, "MASTER");
  await member(nurlan.id, center.id, "MASTER");
  await member(nurlan.id, vostok.id, "MASTER");

  await db.invitation.create({
    data: { organizationId: vostok.id, invitedUserId: bakyt.id, role: "MASTER", invitedById: owner.id },
  });

  // --- Отчёты ---
  const now = new Date();
  const today = businessDayOf(now);
  const dayStart = (day: string) =>
    new Date(dayToDbDate(day).getTime() - TIMEZONE_OFFSET_MINUTES * 60_000);
  const yesterdayStart = new Date(dayStart(today).getTime() - 24 * 3600_000);
  const yesterday = businessDayOf(yesterdayStart);

  type R = {
    org: string;
    master: string;
    by?: string;
    amount: number; // в сомах / долларах
    currency?: string;
    type?: "QR" | "CASH";
    comment?: string;
  };

  const todayList: R[] = [
    { org: center.id, master: damir.id, amount: 500, comment: "Стрижка" },
    { org: center.id, master: damir.id, amount: 300, type: "CASH", comment: "Борода" },
    { org: center.id, master: erlan.id, amount: 800, comment: "Стрижка + борода" },
    { org: center.id, master: erlan.id, amount: 20, currency: "USD", type: "CASH" },
    { org: center.id, master: nurlan.id, amount: 5000, currency: "KZT", type: "CASH", comment: "Клиент из Казахстана" },
    { org: center.id, master: nurlan.id, amount: 500 },
    { org: center.id, master: erlan.id, by: manager.id, amount: 500, type: "CASH", comment: "Внёс управляющий" },
    { org: center.id, master: manager.id, amount: 700, comment: "Сам стриг" },
    { org: vostok.id, master: nurlan.id, amount: 600 },
    { org: vostok.id, master: nurlan.id, amount: 400, type: "CASH" },
    { org: vostok.id, master: damir.id, amount: 700, comment: "Фейд" },
    { org: vostok.id, master: damir.id, amount: 400, type: "CASH" },
  ];
  const yesterdayList: R[] = [
    { org: center.id, master: damir.id, amount: 500 },
    { org: center.id, master: damir.id, amount: 500 },
    { org: center.id, master: erlan.id, amount: 1000, type: "CASH" },
    { org: center.id, master: nurlan.id, amount: 15, currency: "USD" },
    { org: vostok.id, master: nurlan.id, amount: 500 },
    { org: vostok.id, master: damir.id, amount: 600 },
  ];

  const create = (r: R, at: Date, extra: Partial<{ isLate: boolean; receivedAt: Date }> = {}) =>
    db.report.create({
      data: {
        id: randomUUID(),
        organizationId: r.org,
        masterId: r.master,
        createdById: r.by ?? r.master,
        amount: r.amount * 100,
        currency: r.currency ?? "KGS",
        paymentTypeCode: r.type ?? "QR",
        comment: r.comment,
        deviceCreatedAt: at,
        serverReceivedAt: extra.receivedAt ?? at,
        businessDate: dayToDbDate(businessDayOf(at)),
        isLate: extra.isLate ?? false,
      },
    });

  // Сегодня: равномерно от полуночи до текущего момента
  const span = now.getTime() - dayStart(today).getTime();
  const todayReports = [];
  for (const [i, r] of todayList.entries()) {
    const at = new Date(dayStart(today).getTime() + (span * (i + 1)) / (todayList.length + 2));
    todayReports.push(await create(r, at));
  }

  // Вчера: с 10:00 каждые 40 минут
  const yReports = [];
  for (const [i, r] of yesterdayList.entries()) {
    const at = new Date(yesterdayStart.getTime() + (10 * 60 + i * 40) * 60_000);
    yReports.push(await create(r, at));
  }

  // История за 90 дней (позавчера и раньше) — чтобы было что смотреть за 7/30/60/90 дней.
  // Псевдослучайно, но одинаково при каждом запуске сида.
  let seed = 42;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]!;
  const prices = [300, 400, 500, 500, 600, 700, 800, 800, 1000, 1200] as const;
  const staff = [
    { org: center.id, masters: [damir.id, erlan.id, nurlan.id, manager.id] },
    { org: vostok.id, masters: [nurlan.id, damir.id] },
  ];
  const history = [];
  for (let back = 2; back < 90; back++) {
    const dayStartAt = new Date(dayStart(today).getTime() - back * 24 * 3600_000);
    for (const { org, masters } of staff) {
      for (const master of masters) {
        const n = Math.floor(rand() * 6); // 0–5 оплат в день
        for (let k = 0; k < n; k++) {
          const at = new Date(dayStartAt.getTime() + (10 * 60 + Math.floor(rand() * 11 * 60)) * 60_000);
          const usd = rand() < 0.03;
          history.push({
            id: randomUUID(),
            organizationId: org,
            masterId: master,
            createdById: master,
            amount: (usd ? pick([10, 15, 20] as const) : pick(prices)) * 100,
            currency: usd ? "USD" : "KGS",
            paymentTypeCode: rand() < 0.7 ? "QR" : "CASH",
            deviceCreatedAt: at,
            serverReceivedAt: at,
            businessDate: dayToDbDate(businessDayOf(at)),
          });
        }
      }
    }
  }
  await db.report.createMany({ data: history });
  console.log(`История: ${history.length} оплат за 90 дней`);

  // Возможный дубль: Дамир случайно отправил вчерашние 500 дважды за минуту
  const original = yReports[0];
  const dupAt = new Date(original.deviceCreatedAt.getTime() + 60_000);
  const dup = await create(yesterdayList[0], dupAt);
  await db.report.update({ where: { id: dup.id }, data: { duplicateOfId: original.id } });

  // «Отправлен позже»: создан вчера вечером, дошёл до сервера сегодня
  const lateAt = new Date(yesterdayStart.getTime() + 20 * 3600_000);
  const lateReceived = new Date(Math.max(now.getTime(), lateAt.getTime() + 13 * 3600_000));
  await create({ org: center.id, master: nurlan.id, amount: 400, comment: "Был без интернета" }, lateAt, {
    isLate: true,
    receivedAt: lateReceived,
  });

  // Изменённый отчёт: Эрлан исправил 80 → 800
  const edited = todayReports[2];
  await db.reportRevision.create({
    data: {
      reportId: edited.id,
      version: 1,
      action: "EDITED",
      snapshot: snapshot({ ...edited, amount: 8000 }),
      changedById: erlan.id,
    },
  });
  await db.report.update({ where: { id: edited.id }, data: { version: 2, editedAt: now } });

  // Удалённый отчёт
  const removed = await create({ org: center.id, master: damir.id, amount: 5000, comment: "Ошибся суммой" }, new Date(now.getTime() - 60_000));
  await db.reportRevision.create({
    data: { reportId: removed.id, version: 1, action: "DELETED", snapshot: snapshot(removed), changedById: damir.id },
  });
  await db.report.update({
    where: { id: removed.id },
    data: { version: 2, deletedAt: now, deletedById: damir.id },
  });

  console.log(`\nГотово. Сегодня: ${today}, вчера: ${yesterday}`);
  console.log(`Пароль у всех: ${PASSWORD}\n`);
  console.table([
    { login: admin.login, role: "Админ платформы" },
    { login: owner.login, role: "Владелец (Центр, Восток-5)" },
    { login: manager.login, role: "Управляющий (Центр)" },
    { login: damir.login, role: "Мастер (Центр + Восток-5)" },
    { login: erlan.login, role: "Мастер (Центр)" },
    { login: nurlan.login, role: "Мастер (Центр + Восток-5)" },
    { login: bakyt.login, role: "Без точки, есть приглашение в Восток-5" },
  ]);
}

function snapshot(r: {
  amount: number;
  currency: string;
  paymentTypeCode: string;
  comment: string | null;
  masterId: string;
  deletedAt: Date | null;
}) {
  return {
    amount: r.amount,
    currency: r.currency,
    paymentTypeCode: r.paymentTypeCode,
    comment: r.comment,
    masterId: r.masterId,
    deleted: r.deletedAt !== null,
  };
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
