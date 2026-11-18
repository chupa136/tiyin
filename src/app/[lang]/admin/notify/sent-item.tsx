"use client";

import { askConfirm } from "@/components/app-dialog";
import { useActionState, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { Button, Card, ErrorText, Field, Input } from "@/components/ui";
import { useT } from "@/i18n/client";
import { deleteNotificationAction, editNotificationAction, type NotifyEditState } from "../actions";

export type SentItem = {
  id: string;
  title: string;
  body: string;
  audience: string;
  when: string;
  read: number;
  total: number;
};

/** Отправленное уведомление: можно исправить текст или удалить у всех. */
export function SentNotification({ n }: { n: SentItem }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [deleting, startDelete] = useTransition();

  if (editing) return <EditForm n={n} onDone={() => setEditing(false)} />;

  return (
    <Card className={`flex flex-col gap-1 py-3 ${deleting ? "opacity-50" : ""}`}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{n.title}</span>
        <span className="shrink-0 text-xs text-muted">{n.when}</span>
      </div>
      <p className="line-clamp-3 whitespace-pre-wrap text-sm">{n.body}</p>
      <div className="flex flex-wrap justify-between gap-2 text-xs text-muted">
        <span>{n.audience}</span>
        <span>{t.admin.notifyRead(n.read, n.total)}</span>
      </div>
      <div className="mt-1 flex gap-3 text-sm font-medium">
        <button type="button" className="text-accent" onClick={() => setEditing(true)} disabled={deleting}>
          {t.admin.notifyEdit}
        </button>
        <button
          type="button"
          className="text-danger"
          disabled={deleting}
          onClick={async () => {
            if (await askConfirm({ text: t.admin.notifyConfirmDelete(n.title), ok: t.admin.notifyDelete, tone: "danger" }))
              startDelete(() => deleteNotificationAction(n.id));
          }}
        >
          {t.admin.notifyDelete}
        </button>
      </div>
    </Card>
  );
}

function EditForm({ n, onDone }: { n: SentItem; onDone: () => void }) {
  const t = useT();
  const [resend, setResend] = useState(true);
  const [state, action, pending] = useActionState<NotifyEditState, FormData>(async (prev, fd) => {
    const res = await editNotificationAction(n.id, prev, fd);
    if (res.ok) onDone();
    return res;
  }, {});

  return (
    <Card className="py-3">
      <form action={action} className="flex flex-col gap-3">
        <Field label={t.admin.notifyHeading}>
          <Input name="title" defaultValue={n.title} maxLength={100} required />
        </Field>
        <Field label={t.admin.notifyBody}>
          <textarea
            name="body"
            defaultValue={n.body}
            maxLength={1000}
            required
            rows={4}
            className="w-full rounded-2xl border border-border bg-surface px-4 py-3 text-base outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/15"
          />
        </Field>
        <button
          type="button"
          role="checkbox"
          aria-checked={resend}
          onClick={() => setResend((v) => !v)}
          className={`flex items-center gap-3 rounded-2xl border px-3 py-2 text-left text-sm transition ${
            resend ? "border-accent/50 bg-accent/10" : "border-border"
          }`}
        >
          <span
            className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
              resend ? "border-accent bg-accent text-accent-foreground" : "border-border"
            }`}
          >
            {resend && <Icon name="check" className="size-3.5" strokeWidth={3} />}
          </span>
          <span>{t.admin.notifyResend}</span>
        </button>
        {resend && <input type="hidden" name="resend" value="on" />}
        <ErrorText>{state.error}</ErrorText>
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="secondary" onClick={onDone} disabled={pending}>
            {t.admin.notifyCancel}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? t.common.loading : t.admin.notifySave}
          </Button>
        </div>
      </form>
    </Card>
  );
}
