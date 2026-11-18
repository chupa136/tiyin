import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_DAYS, SESSION_RENEW_DAYS } from "@/config/app";
import { db } from "@/lib/db";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/session-cookie";

export type CurrentUser = {
  id: string;
  login: string;
  name: string;
  isAdmin: boolean;
  mustChangePassword: boolean;
  lastOrganizationId: string | null;
  /** День (YYYY-MM-DD), когда выбирал точку — TZ 12е Ж6 */
  orgPickedOn: string | null;
};

const DAY_MS = 24 * 3600_000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  await db.session.create({
    data: {
      tokenHash: hashToken(token),
      userId,
      expiresAt: new Date(Date.now() + SESSION_DAYS * DAY_MS),
    },
  });
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions);
}

async function currentTokenHash(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? hashToken(token) : null;
}

/** Текущий пользователь или null. Один запрос к БД на рендер. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const tokenHash = await currentTokenHash();
  if (!tokenHash) return null;

  const session = await db.session.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      expiresAt: true,
      user: {
        select: {
          id: true,
          login: true,
          name: true,
          isAdmin: true,
          mustChangePassword: true,
          lastOrganizationId: true,
          orgPickedOn: true,
          blockedAt: true,
        },
      },
    },
  });
  const now = Date.now();
  if (!session || session.expiresAt.getTime() <= now) return null;
  // Заблокированный — как не вошедший (сессии и так удаляются при блокировке; это страховка)
  if (session.user.blockedAt) return null;

  // Скользящий срок: продлеваем, если осталось меньше половины. Cookie продлевает proxy.ts.
  if (session.expiresAt.getTime() - now < SESSION_RENEW_DAYS * DAY_MS) {
    await db.session.update({
      where: { id: session.id },
      data: { expiresAt: new Date(now + SESSION_DAYS * DAY_MS) },
    });
  }
  const { id, login, name, isAdmin, mustChangePassword, lastOrganizationId, orgPickedOn } = session.user;
  return {
    id,
    login,
    name,
    isAdmin,
    mustChangePassword,
    lastOrganizationId,
    orgPickedOn: orgPickedOn ? orgPickedOn.toISOString().slice(0, 10) : null,
  };
});

/** Для страниц и действий: без входа — на /login; временный пароль — на смену пароля. */
export async function requireUser(opts: { allowMustChange?: boolean } = {}): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword && !opts.allowMustChange) redirect("/settings/password");
  return user;
}

export async function destroySession(): Promise<void> {
  const tokenHash = await currentTokenHash();
  if (tokenHash) await db.session.deleteMany({ where: { tokenHash } });
  (await cookies()).delete(SESSION_COOKIE);
}

/** Завершить все сессии пользователя, кроме текущей (после смены пароля). */
export async function destroyOtherSessions(userId: string): Promise<void> {
  const tokenHash = await currentTokenHash();
  await db.session.deleteMany({
    where: { userId, ...(tokenHash ? { NOT: { tokenHash } } : {}) },
  });
}
