// Экспорт отчётов точки в CSV (TZ 9, У3). Только владелец/управляющий этой точки (и админ).
import { NextResponse } from "next/server";
import { t } from "@/i18n";
import { getCurrentUser } from "@/lib/auth";
import { buildCsv, csvAmount } from "@/lib/csv";
import { businessDayOf, dbDateToDay, formatTime, todayInBishkek } from "@/lib/dates";
import { db } from "@/lib/db";
import { periodFromParams } from "@/lib/period";
import { canViewOrg } from "@/lib/permissions";
import { orgWhere } from "@/lib/queries";
import { loadActor } from "@/lib/reports";

const MAX_ROWS = 100_000;

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (user.mustChangePassword) return NextResponse.json({ error: "must_change_password" }, { status: 403 });

  const url = new URL(request.url);
  const orgId = url.searchParams.get("org") ?? "";
  const actor = await loadActor(user.id, user.isAdmin);
  // Чужая точка и несуществующая неразличимы — 404
  if (!orgId || !canViewOrg(actor, orgId)) return new NextResponse("Not found", { status: 404 });
  const org = await db.organization.findUnique({ where: { id: orgId }, select: { name: true } });
  if (!org) return new NextResponse("Not found", { status: 404 });

  const sp = Object.fromEntries(url.searchParams);
  const period = periodFromParams(sp, todayInBishkek());
  const rows = await db.report.findMany({
    where: {
      ...orgWhere(orgId, period, { masterId: sp.master || undefined, paymentType: sp.type || undefined }),
      deletedAt: null, // удалённые в выгрузку не идут — как в итогах
    },
    select: {
      businessDate: true,
      deviceCreatedAt: true,
      amount: true,
      currency: true,
      paymentTypeCode: true,
      comment: true,
      photoPath: true,
      isLate: true,
      duplicateOfId: true,
      duplicateDismissed: true,
      version: true,
      master: { select: { name: true } },
      createdBy: { select: { name: true } },
      masterId: true,
      createdById: true,
    },
    orderBy: [{ businessDate: "asc" }, { deviceCreatedAt: "asc" }],
    take: MAX_ROWS,
  });

  const yes = "да";
  const csv = buildCsv(
    ["Дата", "Время", "Мастер", "Внёс", "Сумма", "Валюта", "Тип оплаты", "Комментарий", "Фото", "Отправлен позже", "Возможный дубль", "Изменён"],
    rows.map((r) => [
      dbDateToDay(r.businessDate),
      formatTime(r.deviceCreatedAt),
      r.master.name,
      r.createdById === r.masterId ? "" : r.createdBy.name,
      csvAmount(r.amount),
      r.currency,
      t.paymentTypes[r.paymentTypeCode] ?? r.paymentTypeCode,
      r.comment,
      r.photoPath ? yes : "",
      r.isLate ? yes : "",
      r.duplicateOfId && !r.duplicateDismissed ? yes : "",
      r.version > 1 ? yes : "",
    ]),
  );

  const stamp = businessDayOf(new Date());
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="tyiyn_${period.from}_${period.to}_${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
