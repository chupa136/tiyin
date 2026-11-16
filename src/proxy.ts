// Оптимистичная проверка: нет cookie сессии → на /login. Настоящая проверка — в requireUser()
// и в каждом действии/эндпоинте. Заодно продлевает cookie (скользящая сессия).
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/session-cookie";

export function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const isLogin = request.nextUrl.pathname === "/login";

  if (!token && !isLogin) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const response = NextResponse.next();
  if (token) response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  return response;
}

export const config = {
  // API отвечает 401 сам; статика и PWA-файлы — без проверки.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|manifest.webmanifest|icons|sw.js).*)"],
};
