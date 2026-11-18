"use client";

import type { FeedbackStatus } from "@prisma/client";
import { useActionState, useState } from "react";
import { Button, ErrorText, SuccessText } from "@/components/ui";
import { useT } from "@/i18n/client";
import { updateFeedbackAction, type FeedbackReplyState } from "../actions";

const STATUSES: FeedbackStatus[] = ["NEW", "ACCEPTED", "DONE", "REJECTED"];

/** Статус-«таблетки» + ответ автору. */
export function FeedbackReplyForm({ id, status, reply }: { id: string; status: FeedbackStatus; reply: string | null }) {
  const t = useT();
  const [state, action, pending] = useActionState<FeedbackReplyState, FormData>(updateFeedbackAction.bind(null, id), {});
  const [value, setValue] = useState<FeedbackStatus>(status);
  return (
    <form action={action} className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={t.admin.feedbackStatus}>
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={value === s}
            onClick={() => setValue(s)}
            className={`rounded-full px-3 py-1 text-sm font-medium transition ${value === s ? "bg-accent text-accent-foreground" : "bg-surface-2 text-muted"}`}
          >
            {t.feedback.status[s]}
          </button>
        ))}
      </div>
      <input type="hidden" name="status" value={value} />
      <textarea
        name="reply"
        rows={2}
        maxLength={1000}
        defaultValue={reply ?? ""}
        aria-label={t.admin.feedbackReply}
        placeholder={t.admin.feedbackReply}
        className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
      />
      <span className="text-xs text-muted">{t.admin.feedbackReplyHint}</span>
      <ErrorText>{state.error}</ErrorText>
      {state.ok && <SuccessText>{t.admin.feedbackSaved}</SuccessText>}
      <Button type="submit" variant="secondary" disabled={pending} className="self-start !min-h-10 text-sm">
        {pending ? t.common.loading : t.admin.feedbackSave}
      </Button>
    </form>
  );
}
