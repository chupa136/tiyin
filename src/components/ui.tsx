// Базовые UI-элементы. Крупные зоны нажатия (≥ 44px) — приложение для телефона.
import Link from "next/link";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "danger" | "ghost";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-accent-foreground shadow-card hover:bg-accent-strong",
  secondary: "bg-surface text-foreground border border-border shadow-card hover:bg-surface-2",
  danger: "bg-surface text-danger border border-danger/30 hover:bg-danger/5",
  ghost: "text-accent hover:bg-accent/10",
};

export function buttonClass(variant: Variant = "primary", extra = "") {
  return `inline-flex min-h-12 select-none items-center justify-center gap-2 rounded-2xl px-4 text-base font-semibold transition active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 ${variants[variant]} ${extra}`;
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button {...props} className={buttonClass(variant, className)} />;
}

const fieldClass =
  "min-h-12 w-full rounded-2xl border border-border bg-surface px-4 text-base outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/15";

export function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${fieldClass} ${className}`} />;
}

export function Select({ className = "", ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${fieldClass} ${className}`} />;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl border border-border bg-surface p-4 shadow-card ${className}`}>{children}</div>;
}

export function ErrorText({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">
      {children}
    </p>
  );
}

export function SuccessText({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="rounded-xl bg-accent/10 px-3 py-2 text-sm text-accent">{children}</p>;
}

export function Badge({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "warning" | "danger" | "accent" }) {
  const tones = {
    muted: "bg-surface-2 text-muted",
    warning: "bg-warning/10 text-warning",
    danger: "bg-danger/10 text-danger",
    accent: "bg-accent/10 text-accent",
  };
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

/** Заглушка на время загрузки данных за <Suspense>. Появляется с задержкой (см. globals.css). */
export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="skeleton-delayed flex flex-col gap-3" aria-busy="true">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="h-16 animate-pulse rounded-3xl bg-surface-2" />
      ))}
    </div>
  );
}

/** «← Назад» — заметная кнопка-пилюля высотой 44px, а не мелкая ссылка (жалоба пользователя: легко промахнуться). */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 w-fit shrink-0 select-none items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-base font-semibold text-accent shadow-card transition hover:bg-surface-2 active:scale-[0.97]"
    >
      <span aria-hidden="true">←</span>
      {children}
    </Link>
  );
}

export function PageTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h1 className="text-2xl font-bold tracking-tight">{children}</h1>
      {aside}
    </div>
  );
}

/**
 * Переключатель в стиле приложения (вместо квадратной системной галочки).
 * Это кнопка с role="switch": нажимается вся строка — подпись и пояснение тоже.
 */
export function Switch({
  checked,
  onChange,
  label,
  hint,
  hintTone = "muted",
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: ReactNode;
  hint?: ReactNode;
  hintTone?: "muted" | "warning";
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex w-full items-start gap-3 rounded-2xl text-left text-sm transition active:scale-[0.99] disabled:opacity-50"
    >
      <span className="flex flex-1 flex-col gap-1">
        <span className="font-medium">{label}</span>
        {hint && <span className={hintTone === "warning" ? "text-warning" : "text-muted"}>{hint}</span>}
      </span>
      <span
        aria-hidden
        className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? "bg-accent" : "bg-border"}`}
      >
        <span
          className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-[left] ${checked ? "left-[1.375rem]" : "left-0.5"}`}
        />
      </span>
    </button>
  );
}
