import type { FeedbackStatus } from "@prisma/client";
import { Badge } from "@/components/ui";
import { getT } from "@/i18n/server";

const tones = { NEW: "warning", ACCEPTED: "accent", DONE: "accent", REJECTED: "muted" } as const;

export async function FeedbackStatusBadge({ status }: { status: FeedbackStatus }) {
  const t = await getT();
  return <Badge tone={tones[status]}>{t.feedback.status[status]}</Badge>;
}
