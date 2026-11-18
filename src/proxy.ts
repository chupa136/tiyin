// 1) Оптимистичная проверка: нет cookie сессии → на /login. Настоящая проверка — в requireUser()
//    и в каждом действии/эндпоинте. Заодно продлевает cookie (скользящая сессия).
// 2) Язык: адрес /stats незаметно превращается в /ky/stats (язык из cookie). Страницы лежат в app/[lang],
//    поэтому оболочка каждой страницы собирается отдельно на каждом языке и не смешивается между людьми.
import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LANG, LANG_COOKIE, LANGS, isLang } from "@/i18n/langs";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/session-cookie";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const isLogin = pathname === "/login";

  // Битая %-кодировка (/%E0%A4%A) роняет разбор адреса в Next → 500. Отвечаем 400 сразу.
  try {
    decodeURIComponent(pathname);
  } catch {
    return new NextResponse("Bad Request", { status: 400 });
  }

  if (!token && !isLogin) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Адрес уже с языком (внутренний запрос Next) — не трогаем
  const hasLang = LANGS.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`));
  const cookieLang = request.cookies.get(LANG_COOKIE)?.value;
  const lang = isLang(cookieLang) ? cookieLang : DEFAULT_LANG;
  const response = hasLang
    ? NextResponse.next()
    : NextResponse.rewrite(new URL(`/${lang}${pathname === "/" ? "" : pathname}${search}`, request.url));
  if (token) response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  return response;
}

export const config = {
  // API отвечает 401 сам; статика и PWA-файлы — без проверки.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|manifest.webmanifest|icons|sw.js).*)"],
};
