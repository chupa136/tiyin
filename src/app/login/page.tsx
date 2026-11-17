import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Icon } from "@/components/icons";
import { Card } from "@/components/ui";
import { APP_NAME } from "@/config/app";
import { t } from "@/i18n";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4 py-10">
      <div className="flex flex-col items-center text-center">
        <div className="mb-4 flex size-16 items-center justify-center rounded-3xl bg-gradient-to-br from-accent to-accent-strong text-accent-foreground shadow-card">
          <Icon name="receipt" className="size-8" />
        </div>
        <div className="text-3xl font-bold tracking-tight">{APP_NAME}</div>
        <h1 className="mt-1 text-muted">{t.login.title}</h1>
      </div>
      <Card>
        {/* Проверка «уже вошёл» — отдельно и без заглушки-формы: раньше форма была и заглушкой, и содержимым,
            и на медленном интернете введённый логин стирался, когда одна форма подменяла другую. */}
        <Suspense fallback={null}>
          <RedirectIfLoggedIn />
        </Suspense>
        <LoginForm />
      </Card>
    </main>
  );
}

async function RedirectIfLoggedIn() {
  if (await getCurrentUser()) redirect("/");
  return null;
}
