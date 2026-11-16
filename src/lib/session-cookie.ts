// Настройки cookie сессии. Без server-only: используется и в proxy.ts.
import { SESSION_COOKIE, SESSION_DAYS } from "@/config/app";

export { SESSION_COOKIE };

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: SESSION_DAYS * 24 * 3600,
};
