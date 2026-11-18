// Админка → Выплаты (TZ 12д Г5): все выплаты по всем барбершопам; админ может изменить или удалить любую.
import Link from "next/link";
import { Suspense } from "react";
import type { PayoutStatus } from "@prisma/client";
import { PayoutRowActions } from "@/components/payout-form";
import { Badge, Card, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { requireAdmin } from "@/lib/admin";
import { formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatMoney, sortCurrencies } from "@/lib/money";
import { Pager, pageFromParam } from "../pager";

const PAGE = 30;
const STATUSES: PayoutStatus[] = ["PENDING", "ACCEPTED", "REJECTED"];
const tone = { PENDING: "warning", ACCEPTED: "accent", REJECTED: "danger" } as const;

export default async function AdminPayoutsPage({ searchParams }: PageProps<"/[lang]/admin/payouts">) {
  const t = await getT();
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">{t.admin.payoutsTitle}</h1>
      <p className="text-sm text-muted">{t.admin.payoutsHint}</p>
      <Suspense fallback={<Skeleton lines={6} />}>
        <Payouts searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Payouts({ searchParams }: { searchParams: PageProps<"/[lang]/admin/payouts">["searchParams"] }) {
  const t = await getT();
  await requireAdmin();
  const sp = await searchParams;
  const deleted = sp.status === "deleted";
  const status = STATUSES.find((s) => s === sp.status);
  const page = pageFromParam(sp.page);
  const where = deleted ? { deletedAt: { not: null } } : { deletedAt: null, ...(status ? { status } : {}) };

  const [items, total, counts, deletedCount, currencies] = await Promise.all([
    db.payout.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: {
        user: { select: { name: true, login: true } },
        createdBy: { select: { name: true } },
        editedBy: { select: { name: true } },
        organization: { select: { name: true, business: { select: { name: true } } } },
      },
    }),
    db.payout.count({ where }),
    db.payout.groupBy({ by: ["status"], where: { deletedAt: null }, _count: { _all: true } }),
    db.payout.count({ where: { deletedAt: { not: null } } }),
    db.payout.findMany({ distinct: ["currency"], select: { currency: true } }),
  ]);
  const countOf = new Map(counts.map((c) => [c.status, c._count._all]));
  const all = counts.reduce((n, c) => n + c._count._all, 0);
  const extra = sortCurrencies(currencies.map((c) => c.currency));

  const chip = (value: string | undefined, label: string, n: number) => (
    <Link
      key={value ?? "all"}
      href={value ? `/admin/payouts?status=${value}` : "/admin/payouts"}
      className={`rounded-full px-3 py-1.5 text-sm font-medium ${(sp.status ?? undefined) === value ? "bg-accent text-accent-foreground" : "bg-surface-2 text-muted"}`}
    >
      {label} · {n}
    </Link>
  );

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {chip(undefined, t.admin.payoutsAll, all)}
        {STATUSES.map((s) => chip(s, t.payroll.payoutStatus[s], countOf.get(s) ?? 0))}
        {chip("deleted", t.admin.payoutsDeleted, deletedCount)}
      </div>
      {items.length === 0 && <Card className="text-center text-muted">{t.admin.payoutsEmpty}</Card>}
      <div className="grid items-start gap-3 lg:grid-cols-2">
        {items.map((p) => (
          <Card key={p.id} className={`flex flex-col gap-1.5 ${p.deletedAt ? "opacity-60" : ""}`}>
            <div className="flex items-baseline justify-between gap-3">
              <span className={`tabular text-xl font-bold ${p.deletedAt ? "line-through" : ""}`}>
                {formatMoney(p.amount, p.currency, t.lang)}
              </span>
              {p.deletedAt ? <Badge>{t.admin.payoutDeletedBadge}</Badge> : <Badge tone={tone[p.status]}>{t.payroll.payoutStatus[p.status]}</Badge>}
            </div>
            <span className="font-semibold">{t.admin.payoutTo(p.user.name, p.user.login)}</span>
            <span className="text-xs text-muted">
              {p.organization.business.name} → {p.organization.name} · {formatDateTime(p.createdAt, t.lang)} · {t.payroll.payoutBy(p.createdBy.name)}
            </span>
            {p.editedAt && p.editedBy && (
              <span className="text-xs text-muted">{t.payroll.payoutEdited(p.editedBy.name, formatDateTime(p.editedAt, t.lang))}</span>
            )}
            {p.comment && <p className="whitespace-pre-wrap break-words text-sm">{p.comment}</p>}
            {!p.deletedAt && (
              <div className="mt-1">
                <PayoutRowActions
                  payout={{ id: p.id, amount: p.amount, currency: p.currency, comment: p.comment, status: p.status }}
                  mode="admin"
                  currencies={extra}
                />
              </div>
            )}
          </Card>
        ))}
      </div>
      <Pager
        page={page}
        pages={Math.ceil(total / PAGE)}
        href={(n) => `/admin/payouts?${new URLSearchParams({ ...(sp.status && typeof sp.status === "string" ? { status: sp.status } : {}), page: String(n) })}`}
      />
    </>
  );
}
