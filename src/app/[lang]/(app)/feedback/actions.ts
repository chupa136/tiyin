"use server";

import { refresh } from "next/cache";
import { FEEDBACK_MAX_LENGTH } from "@/config/app";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { db } from "@/lib/db";

export type FeedbackState = { error?: string; ok?: boolean };

/** Жалоба или предложение — уходит только админу. Точка — та, в которой человек сейчас (для контекста). */
export async function sendFeedbackAction(_prev: FeedbackState, fd: FormData): Promise<FeedbackState> {
  const t = await getT();
  const { user, current } = await getContext();
  if (user.isAdmin) return { error: t.common.forbidden };
  const text = String(fd.get("text") ?? "").trim();
  if (!text || text.length > FEEDBACK_MAX_LENGTH) return { error: t.feedback.invalid };
  await db.feedback.create({ data: { userId: user.id, organizationId: current?.organizationId ?? null, text } });
  refresh();
  return { ok: true };
}
