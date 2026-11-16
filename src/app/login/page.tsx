import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui";
import { APP_NAME } from "@/config/app";
import { t } from "@/i18n";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4 py-10">
      <div className="text-center">
        <div className="text-3xl font-bold text-accent">{APP_NAME}</div>
        <h1 className="mt-1 text-muted">{t.login.title}</h1>
      </div>
      <Card>
        <Suspense fallback={<LoginForm />}>
          <RedirectIfLoggedIn />
          <LoginForm />
        </Suspense>
      </Card>
    </main>
  );
}

async function RedirectIfLoggedIn() {
  if (await getCurrentUser()) redirect("/");
  return null;
}
