// Настройки cookie сессии. Без server-only: используется и в proxy.ts.
import { SESSION_COOKIE, SESSION_DAYS } from "@/config/app";

export { SESSION_COOKIE };

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  // В рабочей сборке — только по HTTPS. ALLOW_HTTP_COOKIE=1 — для проверки рабочей сборки
  // с телефона по домашней сети (http://192.168.x.x:3200). На настоящем сервере НЕ включать.
  secure: process.env.NODE_ENV === "production" && process.env.ALLOW_HTTP_COOKIE !== "1",
  path: "/",
  maxAge: SESSION_DAYS * 24 * 3600,
};
