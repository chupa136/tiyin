import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Suspense } from "react";
import { AppDialogHost } from "@/components/app-dialog";
import { OfflineNavigation } from "@/components/offline-navigation";
import { ServiceWorkerRegister } from "@/components/sw-register";
import { APP_NAME } from "@/config/app";
import { I18nProvider } from "@/i18n/client";
import { DEFAULT_LANG, LANGS, isLang } from "@/i18n/langs";
import { lang } from "next/root-params";
import "../globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "cyrillic"],
});

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Учёт оплат и выплат сотрудникам",
  applicationName: APP_NAME,
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  // iPhone: открывать с экрана «Домой» без адресной строки
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // Цвет полоски браузера — под фон приложения в каждой теме (см. globals.css)
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f2f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0e" },
  ],
};

// Язык — корневой параметр: оболочка собирается отдельно для каждого языка (TZ 12б).
export function generateStaticParams() {
  return LANGS.map((l) => ({ lang: l }));
}

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const l = await lang();
  const current = isLang(l) ? l : DEFAULT_LANG;
  return (
    <html lang={current} className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <I18nProvider lang={current}>
          {children}
          {/* Окна «Да / Отмена» в стиле приложения (вместо window.confirm) */}
          <AppDialogHost />
        </I18nProvider>
        {/* Читает адрес страницы — по правилам Next 16 такое в корневом макете только внутри Suspense */}
        <Suspense fallback={null}>
          <ServiceWorkerRegister />
        </Suspense>
        <OfflineNavigation />
      </body>
    </html>
  );
}
