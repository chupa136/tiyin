"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { useT } from "@/i18n/client";
import { useLogout } from "./settings/logout-button";

/** Кружок с буквой в шапке → маленькое меню: аккаунт, быстрые ссылки, «Выйти» внизу. */
export function AccountMenu({
  name,
  login,
  roleLabel,
  isAdmin,
}: {
  name: string;
  login: string;
  roleLabel: string;
  isAdmin: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { pending, logout } = useLogout();

  // Закрыть по нажатию мимо меню и по Esc
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const links: { href: string; label: string; icon: IconName }[] = [
    { href: "/settings/password", label: t.settings.changePassword, icon: "key" },
    // Админ ни в какой точке не работает — приглашения ему не нужны
    ...(isAdmin ? [] : [{ href: "/invitations", label: t.settings.invitations, icon: "mail" as const }]),
    { href: "/settings", label: t.settings.title, icon: "menu" },
  ];
  const item =
    "flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-left text-base font-medium transition active:scale-[0.98] hover:bg-surface-2";

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t.settings.account}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-full transition active:scale-95"
      >
        <span className="text-right text-xs leading-tight">
          <span className="font-medium">{name}</span>
          <br />
          <span className="text-muted">{roleLabel}</span>
        </span>
        <span
          aria-hidden
          className={`flex size-9 items-center justify-center rounded-full text-sm font-bold transition ${
            open ? "bg-accent text-accent-foreground" : "bg-accent/15 text-accent"
          }`}
        >
          {name.trim().charAt(0).toUpperCase()}
        </span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+0.5rem)] z-20 w-64 origin-top-right rounded-3xl border border-border bg-surface p-2 shadow-xl"
        >
          <div className="px-3 pb-2 pt-1">
            <div className="font-semibold">{name}</div>
            <div className="text-sm text-muted">
              @{login}
              {roleLabel && ` · ${roleLabel}`}
            </div>
          </div>
          <div className="my-1 h-px bg-border" />
          {links.map((l) => (
            <Link key={l.href} href={l.href} role="menuitem" className={item} onClick={() => setOpen(false)}>
              <Icon name={l.icon} className="size-5 text-muted" />
              {l.label}
            </Link>
          ))}
          <div className="my-1 h-px bg-border" />
          <button type="button" role="menuitem" disabled={pending} onClick={logout} className={`${item} text-danger`}>
            <Icon name="logout" className="size-5" />
            {pending ? t.common.loading : t.settings.logout}
          </button>
        </div>
      )}
    </div>
  );
}
