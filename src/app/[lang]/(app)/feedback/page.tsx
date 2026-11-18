// Книга жалоб и предложений (TZ 12г): пишут все, читает только админ. Здесь — форма и свои сообщения с ответами.
import { Suspense } from "react";
import { FeedbackStatusBadge } from "@/components/feedback-status";
import { Card, PageTitle, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { FeedbackForm } from "./feedback-form";

export default async function FeedbackPage() {
  const t = await getT();
  return (
    <>
      <PageTitle>{t.feedback.title}</PageTitle>
      <p className="text-sm text-muted">{t.feedback.hint}</p>
      <FeedbackForm />
      <Suspense fallback={<Skeleton lines={2} />}>
        <MyFeedback />
      </Suspense>
    </>
  );
}

async function MyFeedback() {
  const t = await getT();
  const { user } = await getContext();
  const items = await db.feedback.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, text: true, status: true, reply: true, repliedAt: true, createdAt: true },
  });
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-lg font-semibold">{t.feedback.mine}</h2>
      {items.map((f) => (
        <Card key={f.id} className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-xs text-muted">{formatDateTime(f.createdAt, t.lang)}</span>
            <FeedbackStatusBadge status={f.status} />
          </div>
          <p className="whitespace-pre-wrap break-words text-sm">{f.text}</p>
          {f.reply && (
            <div className="rounded-2xl bg-accent/10 px-3 py-2 text-sm">
              <div className="text-xs font-semibold text-accent">{t.feedback.reply}</div>
              <p className="whitespace-pre-wrap break-words">{f.reply}</p>
            </div>
          )}
        </Card>
      ))}
    </section>
  );
}
