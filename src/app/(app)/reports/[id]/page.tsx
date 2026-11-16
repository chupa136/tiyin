import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ReportBadges } from "@/components/reports";
import { Card, PageTitle, Skeleton } from "@/components/ui";
import { currencyName, t } from "@/i18n";
import { dbDateToDay, formatDateTime } from "@/lib/dates";
import { getContext } from "@/lib/context";
import { db } from "@/lib/db";
import { amountToInput, formatMoney } from "@/lib/money";
import { canViewReport } from "@/lib/permissions";
import { reportListSelect, usedCurrencies } from "@/lib/queries";
import { changedFields, snapshotOf, type ReportSnapshot } from "@/lib/report-rules";
import { canAttachPhotoTo, getEditPermissions } from "@/lib/reports";
import { DeleteButton, DismissDuplicateButton, EditReportForm, PhotoUpload, RestoreButton } from "./report-actions";

export default function ReportPage({ params }: PageProps<"/reports/[id]">) {
  return (
    <Suspense fallback={<Skeleton lines={4} />}>
      <Report params={params} />
    </Suspense>
  );
}

const UUID_RE = /^[0-9a-f-]{36}$/i;

async function Report({ params }: { params: PageProps<"/reports/[id]">["params"] }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const { actor } = await getContext();

  const report = await db.report.findUnique({
    where: { id },
    select: {
      ...reportListSelect,
      businessDate: true,
      serverReceivedAt: true,
      revisions: {
        orderBy: { version: "asc" },
        select: { id: true, version: true, action: true, snapshot: true, changedAt: true, changedBy: { select: { name: true } } },
      },
    },
  });
  if (!report) notFound();
  const access = {
    organizationId: report.organizationId,
    masterId: report.masterId,
    createdById: report.createdById,
    businessDay: dbDateToDay(report.businessDate),
    deleted: report.deletedAt !== null,
  };
  if (!canViewReport(actor, access)) notFound();

  const [perms, canAttach, paymentTypes, currencies] = await Promise.all([
    getEditPermissions(actor, id),
    canAttachPhotoTo(actor, id),
    db.paymentType.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    usedCurrencies(report.organizationId),
  ]);
  const hasPhoto = !!report.photoPath && !report.photoDeletedAt;
  // ?v= меняется при замене фото — браузер не покажет старое из кэша
  const photoSrc = hasPhoto ? `/api/photos/${id}?v=${report.photoUploadedAt?.getTime() ?? 0}` : null;

  return (
    <>
      <PageTitle aside={<Link href={`/reports?day=${access.businessDay}`} className="text-accent">{t.common.back}</Link>}>
        {t.report.editTitle}
      </PageTitle>

      <Card className="flex flex-col gap-2">
        <div className={`tabular text-3xl font-bold ${report.deletedAt ? "line-through opacity-60" : ""}`}>
          {formatMoney(report.amount, report.currency)}
        </div>
        <div>
          {t.paymentTypes[report.paymentTypeCode] ?? report.paymentTypeCode} · {report.master.name}
        </div>
        {report.comment && <div className="text-sm">{report.comment}</div>}
        <ReportBadges r={report} />
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm text-muted">
          <dt>{t.report.organization}</dt>
          <dd>{report.organization.name}</dd>
          <dt>{t.report.createdAt}</dt>
          <dd>{formatDateTime(report.deviceCreatedAt)}</dd>
          <dt>{t.report.receivedAt}</dt>
          <dd>{formatDateTime(report.serverReceivedAt)}</dd>
        </dl>
      </Card>

      {photoSrc && (
        <a href={photoSrc} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl border border-border bg-surface">
          {/* eslint-disable-next-line @next/next/no-img-element -- приватное фото через API с проверкой прав */}
          <img src={photoSrc} alt={t.photo.alt} className="max-h-96 w-full object-contain" />
        </a>
      )}
      {report.photoDeletedAt && <p className="text-center text-sm text-muted">{t.photo.expired}</p>}
      {canAttach && <PhotoUpload id={id} hasPhoto={hasPhoto} />}

      {perms.canDismiss && <DismissDuplicateButton id={id} />}

      {perms.canEdit ? (
        <Card className="flex flex-col gap-3">
          <EditReportForm
            id={id}
            amount={amountToInput(report.amount)}
            currency={report.currency}
            paymentType={report.paymentTypeCode}
            comment={report.comment ?? ""}
            paymentTypes={paymentTypes.map((p) => p.code)}
            usedCurrencies={currencies}
          />
          <DeleteButton id={id} />
        </Card>
      ) : perms.canRestore ? (
        <RestoreButton id={id} />
      ) : (
        !report.deletedAt && <p className="text-center text-sm text-muted">{t.report.cannotEdit}</p>
      )}

      <History
        revisions={report.revisions.map((r) => ({ ...r, snapshot: r.snapshot as ReportSnapshot }))}
        current={snapshotOf(report)}
      />
    </>
  );
}

type Revision = {
  id: string;
  version: number;
  action: "EDITED" | "DELETED" | "RESTORED";
  snapshot: ReportSnapshot;
  changedAt: Date;
  changedBy: { name: string };
};

/** История: для каждой правки — что было и что стало (изменённые поля). */
function History({ revisions, current }: { revisions: Revision[]; current: ReportSnapshot }) {
  const states = [...revisions.map((r) => r.snapshot), current];
  const fmt = (s: ReportSnapshot, field: keyof ReportSnapshot): string => {
    switch (field) {
      case "amount":
        return formatMoney(s.amount, s.currency);
      case "currency":
        return currencyName(s.currency);
      case "paymentTypeCode":
        return t.paymentTypes[s.paymentTypeCode] ?? s.paymentTypeCode;
      case "comment":
        return s.comment ? `«${s.comment}»` : "—";
      default:
        return "";
    }
  };

  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold">{t.report.history}</h2>
      {revisions.length === 0 ? (
        <p className="text-sm text-muted">{t.report.historyEmpty}</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {revisions.map((r, i) => {
            const fields = changedFields(states[i], states[i + 1]).filter((f) => f !== "deleted" && f !== "masterId");
            return (
              <li key={r.id} className="rounded-2xl border border-border bg-surface px-4 py-3 text-sm">
                <div className="text-muted">
                  {formatDateTime(r.changedAt)} · {r.changedBy.name}:{" "}
                  <span className="font-medium text-foreground">{t.report.revisionAction[r.action]}</span>
                </div>
                {fields.length > 0 && (
                  <ul className="mt-1">
                    {fields.map((f) => (
                      <li key={f}>
                        <span className="text-danger line-through">{fmt(states[i], f)}</span> →{" "}
                        <span className="font-medium text-accent">{fmt(states[i + 1], f)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
