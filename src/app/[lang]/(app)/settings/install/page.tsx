import { Card, PageTitle } from "@/components/ui";
import { getT } from "@/i18n/server";

// Статическая страница (без данных) — открывается и без сети.
export default async function InstallPage() {
  const t = await getT();
  return (
    <>
      <PageTitle>{t.install.title}</PageTitle>
      <p className="text-muted">{t.install.intro}</p>
      <Steps title={t.install.iphoneTitle} steps={t.install.iphoneSteps} />
      <Steps title={t.install.androidTitle} steps={t.install.androidSteps} />
    </>
  );
}

function Steps({ title, steps }: { title: string; steps: readonly string[] }) {
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <ol className="flex flex-col gap-3">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent/15 text-sm font-bold text-accent">
              {i + 1}
            </span>
            <span className="pt-0.5">{s}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
