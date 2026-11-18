// Экспорт отчётов точки в Excel (.xlsx) (TZ 9, У3). Только владелец/управляющий этой точки (и админ).
// Настоящий .xlsx, а не CSV: на iPhone открывается таблицей, в Excel — ширины колонок, шапка, фильтр, суммы числами.
import { NextResponse } from "next/server";
import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { dbDateToDay, formatTime, todayInBishkek } from "@/lib/dates";
import { db } from "@/lib/db";
import { sortCurrencies } from "@/lib/money";
import { periodFromParams } from "@/lib/period";
import { canViewOrg } from "@/lib/permissions";
import { orgWhere } from "@/lib/queries";
import { loadActor } from "@/lib/reports";
import { buildXlsx, type XlsxCell } from "@/lib/xlsx";

const MAX_ROWS = 100_000;

export async function GET(request: Request) {
  const t = await getT();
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
      masterId: true,
      createdById: true,
      master: { select: { name: true } },
      createdBy: { select: { name: true } },
    },
    orderBy: [{ businessDate: "asc" }, { deviceCreatedAt: "asc" }],
    take: MAX_ROWS,
  });

  // Итоги внизу: по каждой валюте — всего и по типам оплаты (валюты не складываем)
  const sums = new Map<string, Map<string, number>>();
  for (const r of rows) {
    const byType = sums.get(r.currency) ?? new Map<string, number>();
    byType.set(r.paymentTypeCode, (byType.get(r.paymentTypeCode) ?? 0) + r.amount);
    sums.set(r.currency, byType);
  }
  const footer: XlsxCell[][] = [];
  for (const currency of sortCurrencies([...sums.keys()])) {
    const byType = sums.get(currency)!;
    const total = [...byType.values()].reduce((a, b) => a + b, 0);
    footer.push(["", "", { bold: t.common.total }, "", { money: total }, currency]);
    for (const [type, sum] of [...byType.entries()].sort()) {
      footer.push(["", "", `  ${t.paymentTypes[type] ?? type}`, "", { money: sum }, currency]);
    }
  }

  const file = buildXlsx({
    name: org.name,
    columns: [
      { header: t.exportXlsx.columns.date, width: 11 },
      { header: t.exportXlsx.columns.time, width: 7 },
      { header: t.exportXlsx.columns.master, width: 16 },
      { header: t.exportXlsx.columns.enteredBy, width: 14 },
      { header: t.exportXlsx.columns.amount, width: 12 },
      { header: t.exportXlsx.columns.currency, width: 8 },
      { header: t.exportXlsx.columns.paymentType, width: 11 },
      { header: t.exportXlsx.columns.comment, width: 32 },
      { header: t.exportXlsx.columns.photo, width: 6 },
      { header: t.exportXlsx.columns.late, width: 9 },
      { header: t.exportXlsx.columns.duplicate, width: 9 },
      { header: t.exportXlsx.columns.edited, width: 9 },
    ],
    rows: rows.map((r) => [
      { date: dbDateToDay(r.businessDate) },
      formatTime(r.deviceCreatedAt, t.lang),
      r.master.name,
      r.createdById === r.masterId ? "" : r.createdBy.name,
      { money: r.amount },
      r.currency,
      t.paymentTypes[r.paymentTypeCode] ?? r.paymentTypeCode,
      r.comment,
      r.photoPath ? t.exportXlsx.yes : "",
      r.isLate ? t.exportXlsx.yes : "",
      r.duplicateOfId && !r.duplicateDismissed ? t.exportXlsx.yes : "",
      r.version > 1 ? t.exportXlsx.yes : "",
    ]),
    footer,
  });

  const name = period.from === period.to ? period.from : `${period.from}_${period.to}`;
  return new NextResponse(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="tyiyn_${name}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
