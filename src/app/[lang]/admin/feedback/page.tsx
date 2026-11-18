// Админка → Жалобы и предложения (TZ 12г): новые сверху, статус и ответ автору.
import Link from "next/link";
import { Suspense } from "react";
import type { FeedbackStatus } from "@prisma/client";
import { FeedbackStatusBadge } from "@/components/feedback-status";
import { Card, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { requireAdmin } from "@/lib/admin";
import { formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { Pager, pageFromParam } from "../pager";
import { FeedbackReplyForm } from "./feedback-item";

const PAGE = 30;
const STATUSES: FeedbackStatus[] = ["NEW", "ACCEPTED", "DONE", "REJECTED"];

export default async function AdminFeedbackPage({ searchParams }: PageProps<"/[lang]/admin/feedback">) {
  const t = await getT();
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">{t.admin.feedbackTitle}</h1>
      <p className="text-sm text-muted">{t.admin.feedbackHint}</p>
      <Suspense fallback={<Skeleton lines={6} />}>
        <Feedback searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Feedback({ searchParams }: { searchParams: PageProps<"/[lang]/admin/feedback">["searchParams"] }) {
  const t = await getT();
  await requireAdmin();
  const sp = await searchParams;
  const status = STATUSES.find((s) => s === sp.status);
  const page = pageFromParam(sp.page);
  const where = status ? { status } : {};
  const [items, total, counts] = await Promise.all([
    db.feedback.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: {
        user: { select: { name: true, login: true } },
        organization: { select: { name: true, business: { select: { name: true } } } },
      },
    }),
    db.feedback.count({ where }),
    db.feedback.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const countOf = new Map(counts.map((c) => [c.status, c._count._all]));
  const all = counts.reduce((n, c) => n + c._count._all, 0);

  const chip = (value: FeedbackStatus | undefined, label: string, n: number) => (
    <Link
      key={value ?? "all"}
      href={value ? `/admin/feedback?status=${value}` : "/admin/feedback"}
      className={`rounded-full px-3 py-1.5 text-sm font-medium ${status === value ? "bg-accent text-accent-foreground" : "bg-surface-2 text-muted"}`}
    >
      {label} · {n}
    </Link>
  );

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {chip(undefined, t.admin.feedbackFilterAll, all)}
        {STATUSES.map((s) => chip(s, t.feedback.status[s], countOf.get(s) ?? 0))}
      </div>
      {items.length === 0 && <Card className="text-center text-muted">{t.admin.feedbackEmpty}</Card>}
      <div className="grid items-start gap-3 lg:grid-cols-2">
        {items.map((f) => (
          <Card key={f.id} className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col">
                <span className="font-semibold">{t.admin.feedbackFrom(f.user.name, f.user.login)}</span>
                <span className="text-xs text-muted">
                  {formatDateTime(f.createdAt, t.lang)}
                  {f.organization && ` · ${f.organization.business.name} → ${f.organization.name}`}
                </span>
              </div>
              <FeedbackStatusBadge status={f.status} />
            </div>
            <p className="whitespace-pre-wrap break-words">{f.text}</p>
            <FeedbackReplyForm id={f.id} status={f.status} reply={f.reply} />
          </Card>
        ))}
      </div>
      <Pager
        page={page}
        pages={Math.ceil(total / PAGE)}
        href={(p) => `/admin/feedback?${new URLSearchParams({ ...(status ? { status } : {}), page: String(p) })}`}
      />
    </>
  );
}
