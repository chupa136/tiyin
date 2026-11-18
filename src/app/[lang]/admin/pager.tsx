import Link from "next/link";
import { getT } from "@/i18n/server";

/** «← Назад · Стр. 2 из 10 · Вперёд →» — по 50 строк на страницу, чтобы не грузить всё сразу. */
export async function Pager({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  const t = await getT();
  if (pages <= 1) return null;
  const btn = "rounded-xl border border-border px-3 py-1.5 hover:bg-surface-2";
  return (
    <div className="flex items-center justify-center gap-3 text-sm">
      {page > 1 ? (
        <Link href={href(page - 1)} className={btn}>
          {t.admin.prev}
        </Link>
      ) : (
        <span className="px-3 py-1.5 opacity-30">{t.admin.prev}</span>
      )}
      <span className="text-muted">{t.admin.page(page, pages)}</span>
      {page < pages ? (
        <Link href={href(page + 1)} className={btn}>
          {t.admin.next}
        </Link>
      ) : (
        <span className="px-3 py-1.5 opacity-30">{t.admin.next}</span>
      )}
    </div>
  );
}

export function pageFromParam(v: string | string[] | undefined): number {
  return Math.max(1, Number.parseInt(typeof v === "string" ? v : "", 10) || 1);
}
