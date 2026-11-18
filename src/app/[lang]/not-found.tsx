import { Card, buttonClass } from "@/components/ui";
import { getT } from "@/i18n/server";

// Обычная ссылка <a>, а не <Link>: полная загрузка главной сбрасывает всё, что запомнил браузер.
export default async function NotFound() {
  const t = await getT();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4">
      <Card className="flex flex-col gap-1">
        <h1 className="text-lg font-semibold">{t.common.notFound}</h1>
        <p className="text-sm text-muted">{t.common.notFoundText}</p>
      </Card>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- нужна полная перезагрузка */}
      <a href="/" className={buttonClass("primary")}>
        {t.common.toHome}
      </a>
    </main>
  );
}
