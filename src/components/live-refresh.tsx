"use client";

// Живое обновление списка отчётов (TZ 12д Б1): пока вкладка открыта — раз в 15 с спрашиваем
// «отпечаток» отчётов; изменился (новый, правка, удаление) — страница перерисовывается сама.
// Вкладка свёрнута — не спрашиваем; вернулись — спрашиваем сразу.
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useT } from "@/i18n/client";

const POLL_MS = 15_000;

export function LiveRefresh({ org }: { org?: string }) {
  const t = useT();
  const router = useRouter();
  const last = useRef<string | null>(null);

  useEffect(() => {
    const url = `/api/reports/stamp${org ? `?org=${encodeURIComponent(org)}` : ""}`;
    let stopped = false;
    const check = async () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok || stopped) return;
        const { stamp } = (await res.json()) as { stamp: string };
        if (last.current !== null && stamp !== last.current) router.refresh();
        last.current = stamp;
      } catch {
        // нет сети — спросим в следующий раз
      }
    };
    void check();
    const timer = window.setInterval(() => void check(), POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [org, router]);

  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
      <span aria-hidden className="size-2 animate-pulse rounded-full bg-accent" />
      {t.admin.sort.live}
    </span>
  );
}
