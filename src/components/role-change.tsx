"use client";

import type { Role } from "@prisma/client";
import { useState, useTransition } from "react";
import { Dropdown } from "@/components/dropdown";
import { LazyDialog } from "@/components/lazy-dialog";
import { useT } from "@/i18n/client";

type Result = { error?: string; ok?: boolean };

/**
 * Выбор роли (управляющий ↔ мастер) с подтверждением: роль меняется только после «Да»,
 * а в окне сказано, что изменится для человека. Общий для «Команды» и админки.
 */
export function RoleChange({
  name,
  role,
  run,
  className = "w-40",
}: {
  name: string;
  role: Role;
  run: (role: Role) => Promise<Result>;
  className?: string;
}) {
  const t = useT();
  const [asked, setAsked] = useState<Role | null>(null);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  function confirm() {
    if (!asked) return;
    start(async () => {
      const r = await run(asked);
      if (r.error) setError(r.error);
      else setAsked(null);
    });
  }

  return (
    <span className="flex flex-col items-end gap-1">
      <Dropdown
        size="sm"
        value={role}
        disabled={pending}
        ariaLabel={t.team.role}
        onChange={(v) => {
          setError(undefined);
          setAsked(v as Role);
        }}
        options={[
          { value: "MANAGER", label: t.roles.MANAGER },
          { value: "MASTER", label: t.roles.MASTER },
        ]}
        className={className}
      />
      {error && !asked && <span className="text-xs text-danger">{error}</span>}

      <LazyDialog open={asked !== null} onClose={() => setAsked(null)}>
        {asked && (
          <div className="flex flex-col gap-3 p-5 text-left">
            <h2 className="text-lg font-semibold">{t.team.roleConfirmTitle}</h2>
            <p>
              {t.team.roleConfirm(name, t.roles[role], t.roles[asked])}
            </p>
            <p className="text-sm text-muted">{asked === "MANAGER" ? t.team.roleManagerMeans : t.team.roleMasterMeans}</p>
            {error && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAsked(null)}
                className="rounded-2xl px-4 py-2 text-sm font-medium hover:bg-surface-2"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={confirm}
                className="rounded-2xl bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground disabled:opacity-40"
              >
                {pending ? t.common.loading : t.team.roleConfirmYes(t.roles[asked])}
              </button>
            </div>
          </div>
        )}
      </LazyDialog>
    </span>
  );
}
