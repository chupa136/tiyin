"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button, ErrorText, SuccessText } from "@/components/ui";
import { FEEDBACK_MAX_LENGTH } from "@/config/app";
import { useT } from "@/i18n/client";
import { sendFeedbackAction, type FeedbackState } from "./actions";

export function FeedbackForm() {
  const t = useT();
  const [state, action, pending] = useActionState<FeedbackState, FormData>(sendFeedbackAction, {});
  const form = useRef<HTMLFormElement>(null);
  // Отправили — поле очищаем, чтобы не отправить то же второй раз
  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state]);

  return (
    <form ref={form} action={action} className="flex flex-col gap-3">
      <textarea
        name="text"
        required
        rows={5}
        maxLength={FEEDBACK_MAX_LENGTH}
        aria-label={t.feedback.title}
        placeholder={t.feedback.placeholder}
        className="w-full rounded-2xl border border-border bg-surface px-4 py-3 text-base outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/15"
      />
      <ErrorText>{state.error}</ErrorText>
      {state.ok && <SuccessText>{t.feedback.sent}</SuccessText>}
      <Button type="submit" disabled={pending}>
        {pending ? t.common.loading : t.feedback.send}
      </Button>
    </form>
  );
}
