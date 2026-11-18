"use server";

import type { Role } from "@prisma/client";
import { refresh } from "next/cache";
import { PASSWORD_MIN_LENGTH } from "@/config/app";
import { getT } from "@/i18n/server";
import { adminOrNull, logAdmin } from "@/lib/admin";
import { dayToDbDate, dbDateToDay, formatDay, isValidDay, todayInBishkek } from "@/lib/dates";
import { db } from "@/lib/db";
import { LOGIN_RE, chosenPassword, hashPassword, normalizeLogin } from "@/lib/password";
import { formatMoney } from "@/lib/money";
import { recipientsByRoles, recipientsInOrg } from "@/lib/notifications";
import { inviteToOrg } from "@/lib/invitations";
import { normalizeTitle } from "@/lib/job-title";
import { deletePayout, editPayout } from "@/lib/payouts";
import { extendSubscription } from "@/lib/subscription";

export type CreateBusinessState = {
  error?: string;
  created?: { name: string; login: string; password: string };
};
export type AdminState = { error?: string; ok?: boolean; name?: string; password?: string };
export type ActionResult = { error?: string; ok?: boolean };

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const forbidden = async (): Promise<ActionResult> => ({ error: (await getT()).common.forbidden });

/** Обёртка: проверка админа, запись в журнал, обновление страницы. */
async function asAdmin(
  fn: (adminId: string) => Promise<ActionResult & { log?: [action: string, type: string, id: string, summary: string] }>,
): Promise<ActionResult> {
  const admin = await adminOrNull();
  if (!admin) return forbidden();
  const { log, ...result } = await fn(admin.id);
  if (log && !result.error) {
    await logAdmin(admin.id, ...log);
    refresh();
  }
  return result;
}

// ---------- Создание ----------

/** Барбершоп + первая точка + владелец (новый аккаунт с временным паролем). */
export async function createBusinessAction(_prev: CreateBusinessState, fd: FormData): Promise<CreateBusinessState> {
  const t = await getT();
  const admin = await adminOrNull();
  if (!admin) return forbidden();

  const businessName = text(fd, "businessName");
  const orgName = text(fd, "orgName");
  const ownerName = text(fd, "ownerName");
  const login = normalizeLogin(text(fd, "ownerLogin"));

  if (!businessName) return { error: t.admin.invalidBusinessName };
  if (!orgName) return { error: t.admin.invalidOrgName };
  if (!ownerName) return { error: t.team.invalidName };
  if (!LOGIN_RE.test(login)) return { error: t.team.invalidLogin };
  if (await db.user.findUnique({ where: { login }, select: { id: true } })) return { error: t.team.loginTaken };

  const password = chosenPassword(fd.get("tempPassword"));
  if (!password) return { error: t.password.tooShort(PASSWORD_MIN_LENGTH) };
  const passwordHash = await hashPassword(password);
  const businessId = await db.$transaction(async (tx) => {
    const owner = await tx.user.create({ data: { login, name: ownerName, passwordHash, mustChangePassword: true } });
    const business = await tx.business.create({ data: { name: businessName, ownerId: owner.id } });
    const org = await tx.organization.create({
      data: { name: orgName, businessId: business.id, memberships: { create: { userId: owner.id, role: "OWNER" } } },
    });
    await tx.user.update({ where: { id: owner.id }, data: { lastOrganizationId: org.id } });
    return business.id;
  });

  await logAdmin(admin.id, "Создан барбершоп", "business", businessId, `${businessName} (владелец ${ownerName} @${login})`);
  refresh();
  return { created: { name: ownerName, login, password } };
}

/** Новая точка барбершопа; владелец барбершопа сразу в ней владелец. */
export async function createOrgAction(businessId: string, _prev: AdminState, fd: FormData): Promise<AdminState> {
  const t = await getT();
  return asAdmin(async () => {
    const name = text(fd, "name");
    if (!name) return { error: t.admin.invalidOrgName };
    const business = await db.business.findUnique({ where: { id: businessId }, select: { ownerId: true, name: true } });
    if (!business) return { error: t.common.error };
    const org = await db.organization.create({
      data: { name, businessId, memberships: { create: { userId: business.ownerId, role: "OWNER" } } },
    });
    return { ok: true, log: ["Добавлена точка", "org", org.id, `${business.name} → ${name}`] };
  });
}

/** Сброс пароля любому пользователю (кроме себя): временный пароль, все входы сбрасываются. */
export async function adminResetPasswordAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  return resetPassword(normalizeLogin(text(fd, "login")), text(fd, "tempPassword"));
}

export async function resetPasswordByIdAction(userId: string, tempPassword = ""): Promise<AdminState> {
  const t = await getT();
  if (!(await adminOrNull())) return forbidden();
  const u = await db.user.findUnique({ where: { id: userId }, select: { login: true } });
  return u ? resetPassword(u.login, tempPassword) : { error: t.team.userNotFound };
}

async function resetPassword(login: string, tempPassword: string): Promise<AdminState> {
  const t = await getT();
  const admin = await adminOrNull();
  if (!admin) return forbidden();
  const target = await db.user.findUnique({ where: { login }, select: { id: true, name: true, isAdmin: true } });
  if (!target) return { error: t.team.userNotFound };
  if (target.id === admin.id) return { error: t.admin.resetSelf };
  if (target.isAdmin) return { error: t.admin.adminProtected };

  const password = chosenPassword(tempPassword);
  if (!password) return { error: t.password.tooShort(PASSWORD_MIN_LENGTH) };
  await db.$transaction([
    db.user.update({
      where: { id: target.id },
      data: { passwordHash: await hashPassword(password), mustChangePassword: true, failedLogins: 0, lockedUntil: null },
    }),
    db.session.deleteMany({ where: { userId: target.id } }),
  ]);
  await logAdmin(admin.id, "Сброшен пароль", "user", target.id, `${target.name} @${login}`);
  return { ok: true, name: target.name, password };
}

// ---------- Блокировки ----------

export async function setUserBlockedAction(userId: string, blocked: boolean): Promise<ActionResult> {
  const t = await getT();
  return asAdmin(async (adminId) => {
    if (userId === adminId) return { error: t.admin.selfAction };
    const u = await db.user.findUnique({ where: { id: userId }, select: { name: true, login: true, isAdmin: true } });
    if (!u) return { error: t.team.userNotFound };
    if (u.isAdmin) return { error: t.admin.adminProtected };
    await db.$transaction([
      db.user.update({ where: { id: userId }, data: { blockedAt: blocked ? new Date() : null } }),
      // Блокировка выкидывает со всех устройств сразу
      ...(blocked ? [db.session.deleteMany({ where: { userId } })] : []),
    ]);
    return { ok: true, log: [blocked ? "Заблокирован пользователь" : "Разблокирован пользователь", "user", userId, `${u.name} @${u.login}`] };
  });
}

export async function setBusinessBlockedAction(businessId: string, blocked: boolean): Promise<ActionResult> {
  return asAdmin(async () => {
    const b = await db.business.update({ where: { id: businessId }, data: { blockedAt: blocked ? new Date() : null } });
    return { ok: true, log: [blocked ? "Заблокирован барбершоп" : "Разблокирован барбершоп", "business", businessId, b.name] };
  });
}

export async function setOrgBlockedAction(orgId: string, blocked: boolean): Promise<ActionResult> {
  return asAdmin(async () => {
    const o = await db.organization.update({
      where: { id: orgId },
      data: { archivedAt: blocked ? new Date() : null },
      select: { name: true, business: { select: { name: true } } },
    });
    return { ok: true, log: [blocked ? "Заблокирована точка" : "Разблокирована точка", "org", orgId, `${o.business.name} → ${o.name}`] };
  });
}

// ---------- Люди в точках ----------

export async function setMembershipActiveAction(membershipId: string, active: boolean): Promise<ActionResult> {
  const t = await getT();
  return asAdmin(async () => {
    const m = await db.membership.findUnique({
      where: { id: membershipId },
      select: { role: true, user: { select: { name: true } }, organization: { select: { name: true } } },
    });
    if (!m) return { error: t.common.error };
    if (m.role === "OWNER" && !active) return { error: t.admin.ownerProtected };
    await db.membership.update({
      where: { id: membershipId },
      data: { active, deactivatedAt: active ? null : new Date() },
    });
    return { ok: true, log: [active ? "Возвращён в точку" : "Убран из точки", "membership", membershipId, `${m.user.name} — ${m.organization.name}`] };
  });
}

export async function setRoleAction(membershipId: string, role: Role): Promise<ActionResult> {
  const t = await getT();
  return asAdmin(async () => {
    if (role !== "MANAGER" && role !== "MASTER") return forbidden();
    const m = await db.membership.findUnique({
      where: { id: membershipId },
      select: { role: true, user: { select: { name: true } }, organization: { select: { name: true } } },
    });
    if (!m) return { error: t.common.error };
    if (m.role === "OWNER") return { error: t.admin.ownerProtected };
    if (m.role === role) return { ok: true };
    await db.membership.update({ where: { id: membershipId }, data: { role } });
    return { ok: true, log: ["Изменена роль", "membership", membershipId, `${m.user.name} — ${m.organization.name}: ${t.roles[m.role]} → ${t.roles[role]}`] };
  });
}

/** Должность словами (TZ 12д Е4). Пусто — снова по роли. */
export async function setMemberTitleAction(membershipId: string, title: string): Promise<ActionResult> {
  const t = await getT();
  return asAdmin(async () => {
    const m = await db.membership.findUnique({
      where: { id: membershipId },
      select: { user: { select: { name: true } }, organization: { select: { name: true } } },
    });
    if (!m) return { error: t.common.error };
    const value = normalizeTitle(title);
    await db.membership.update({ where: { id: membershipId }, data: { title: value } });
    return { ok: true, log: ["Должность", "membership", membershipId, `${m.user.name} — ${m.organization.name}: ${value ?? "—"}`] };
  });
}

// ---------- Переименование ----------

export async function renameAction(kind: "user" | "org" | "business", id: string, name: string): Promise<ActionResult> {
  const t = await getT();
  return asAdmin(async () => {
    const value = name.trim();
    if (!value || value.length > 100) return { error: t.team.invalidName };
    const select = { name: true } as const;
    const old =
      kind === "user"
        ? await db.user.findUnique({ where: { id }, select })
        : kind === "org"
          ? await db.organization.findUnique({ where: { id }, select })
          : await db.business.findUnique({ where: { id }, select });
    if (!old) return { error: t.common.error };
    if (kind === "user") await db.user.update({ where: { id }, data: { name: value } });
    else if (kind === "org") await db.organization.update({ where: { id }, data: { name: value } });
    else await db.business.update({ where: { id }, data: { name: value } });
    return { ok: true, log: ["Переименование", kind, id, `${old.name} → ${value}`] };
  });
}

// ---------- Удаление (только пустого) ----------

export async function deleteOrgAction(orgId: string): Promise<ActionResult> {
  const t = await getT();
  return asAdmin(async () => {
    const o = await db.organization.findUnique({
      where: { id: orgId },
      select: { name: true, business: { select: { name: true } }, _count: { select: { reports: true, payouts: true } } },
    });
    if (!o) return { error: t.common.error };
    if (o._count.reports + o._count.payouts > 0) return { error: t.admin.hasReports };
    await db.$transaction([
      db.payRate.deleteMany({ where: { organizationId: orgId } }),
      db.cashCount.deleteMany({ where: { organizationId: orgId } }),
      db.invitation.deleteMany({ where: { organizationId: orgId } }),
      db.membership.deleteMany({ where: { organizationId: orgId } }),
      db.user.updateMany({ where: { lastOrganizationId: orgId }, data: { lastOrganizationId: null } }),
      db.organization.delete({ where: { id: orgId } }),
    ]);
    return { ok: true, log: ["Удалена пустая точка", "org", orgId, `${o.business.name} → ${o.name}`] };
  });
}

export async function deleteBusinessAction(businessId: string): Promise<ActionResult> {
  const t = await getT();
  return asAdmin(async () => {
    const b = await db.business.findUnique({
      where: { id: businessId },
      select: { name: true, organizations: { select: { id: true, _count: { select: { reports: true, payouts: true } } } } },
    });
    if (!b) return { error: t.common.error };
    if (b.organizations.some((o) => o._count.reports + o._count.payouts > 0)) return { error: t.admin.hasReports };
    const ids = b.organizations.map((o) => o.id);
    await db.$transaction([
      db.payRate.deleteMany({ where: { organizationId: { in: ids } } }),
      db.cashCount.deleteMany({ where: { organizationId: { in: ids } } }),
      db.invitation.deleteMany({ where: { organizationId: { in: ids } } }),
      db.membership.deleteMany({ where: { organizationId: { in: ids } } }),
      db.user.updateMany({ where: { lastOrganizationId: { in: ids } }, data: { lastOrganizationId: null } }),
      db.organization.deleteMany({ where: { id: { in: ids } } }),
      db.business.delete({ where: { id: businessId } }),
    ]);
    return { ok: true, log: ["Удалён пустой барбершоп", "business", businessId, b.name] };
  });
}

export async function deleteUserAction(userId: string): Promise<ActionResult> {
  const t = await getT();
  return asAdmin(async (adminId) => {
    if (userId === adminId) return { error: t.admin.selfAction };
    const u = await db.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        login: true,
        isAdmin: true,
        _count: {
          select: {
            reportsAsMaster: true,
            reportsCreated: true,
            revisions: true,
            ownedBusinesses: true,
            invitationsSent: true,
            payouts: true,
            payoutsCreated: true,
            payRatesCreated: true,
            feedback: true,
          },
        },
      },
    });
    if (!u) return { error: t.team.userNotFound };
    if (u.isAdmin) return { error: t.admin.adminProtected };
    const c = u._count;
    const data = c.reportsAsMaster + c.reportsCreated + c.revisions + c.ownedBusinesses + c.invitationsSent;
    if (data + c.payouts + c.payoutsCreated + c.payRatesCreated + c.feedback > 0) {
      return { error: t.admin.userHasData };
    }
    await db.$transaction([
      db.session.deleteMany({ where: { userId } }),
      db.invitation.deleteMany({ where: { invitedUserId: userId } }),
      db.membership.deleteMany({ where: { userId } }),
      db.payRate.deleteMany({ where: { userId } }),
      db.servicePrice.deleteMany({ where: { userId } }),
      db.notificationRecipient.deleteMany({ where: { userId } }),
      db.user.delete({ where: { id: userId } }),
    ]);
    return { ok: true, log: ["Удалён пустой пользователь", "user", userId, `${u.name} @${u.login}`] };
  });
}

// ---------- Подписка ----------

/** Продлить на месяц/год, поставить конкретную дату или перестать вести срок. */
export async function setSubscriptionAction(
  businessId: string,
  mode: "month" | "year" | "date" | "clear",
  date?: string,
): Promise<ActionResult> {
  const t = await getT();
  return asAdmin(async () => {
    const b = await db.business.findUnique({ where: { id: businessId }, select: { name: true, paidUntil: true } });
    if (!b) return { error: t.common.error };
    const today = todayInBishkek();
    const current = b.paidUntil ? dbDateToDay(b.paidUntil) : null;
    let until: string | null;
    if (mode === "clear") until = null;
    else if (mode === "date") {
      if (!date || !isValidDay(date)) return { error: t.payroll.invalidDate };
      until = date;
    } else until = extendSubscription(current, today, { months: mode === "year" ? 12 : 1 });

    await db.business.update({ where: { id: businessId }, data: { paidUntil: until ? dayToDbDate(until) : null } });
    const summary = until ? `${b.name}: оплачено до ${formatDay(until, t.lang)}` : `${b.name}: срок не ведётся`;
    return { ok: true, log: ["Подписка", "business", businessId, summary] };
  });
}

// ---------- Уведомления ----------

export type NotifyState = { error?: string; sent?: number };
const NOTIFY_TITLE_MAX = 100;
const NOTIFY_BODY_MAX = 1000;
const ROLES: Role[] = ["OWNER", "MANAGER", "MASTER"];

/**
 * Отправить уведомление: «всем» (по ролям) или выбранным людям одной точки.
 * Получатели фиксируются в момент отправки; админам не приходит.
 */
export async function sendNotificationAction(_prev: NotifyState, fd: FormData): Promise<NotifyState> {
  const t = await getT();
  const admin = await adminOrNull();
  if (!admin) return forbidden();
  const title = text(fd, "title").slice(0, NOTIFY_TITLE_MAX);
  const body = text(fd, "body").slice(0, NOTIFY_BODY_MAX);
  if (!title || !body) return { error: t.admin.notifyInvalid };

  let userIds: string[];
  let audience: string;
  if (fd.get("mode") === "org") {
    const orgId = text(fd, "orgId");
    const org = await db.organization.findUnique({ where: { id: orgId }, select: { name: true, business: { select: { name: true } } } });
    if (!org) return { error: t.admin.notifyNobody };
    userIds = await recipientsInOrg(orgId, fd.getAll("userId").map(String));
    audience = t.admin.notifyAudienceOrg(`${org.business.name} · ${org.name}`, userIds.length);
  } else {
    const roles = ROLES.filter((r) => fd.getAll("role").includes(r));
    userIds = roles.length ? await recipientsByRoles(roles) : [];
    audience = t.admin.notifyAudienceAll(roles.map((r) => t.roles[r].toLowerCase()).join(", "));
  }
  if (userIds.length === 0) return { error: t.admin.notifyNobody };

  const n = await db.notification.create({
    data: { title, body, audience, createdById: admin.id, recipients: { createMany: { data: userIds.map((userId) => ({ userId })) } } },
  });
  await logAdmin(admin.id, "Уведомление", "notification", n.id, `${title} → ${audience}`);
  refresh();
  return { sent: userIds.length };
}

export type NotifyEditState = { error?: string; ok?: boolean };

/** Исправить отправленное. По желанию — снова «непрочитанное», чтобы все увидели исправленный текст. */
export async function editNotificationAction(id: string, _prev: NotifyEditState, fd: FormData): Promise<NotifyEditState> {
  const t = await getT();
  const admin = await adminOrNull();
  if (!admin) return forbidden();
  const title = text(fd, "title").slice(0, NOTIFY_TITLE_MAX);
  const body = text(fd, "body").slice(0, NOTIFY_BODY_MAX);
  if (!title || !body) return { error: t.admin.notifyInvalid };
  const old = await db.notification.findUnique({ where: { id }, select: { title: true } });
  if (!old) return { error: t.common.error };

  await db.$transaction([
    db.notification.update({ where: { id }, data: { title, body } }),
    ...(fd.get("resend") === "on"
      ? [db.notificationRecipient.updateMany({ where: { notificationId: id }, data: { readAt: null } })]
      : []),
  ]);
  await logAdmin(admin.id, "Уведомление изменено", "notification", id, `${old.title} → ${title}`);
  refresh();
  return { ok: true };
}

/** Удалить отправленное — пропадает у всех. В журнале админа остаётся запись с текстом. */
export async function deleteNotificationAction(id: string): Promise<void> {
  const admin = await adminOrNull();
  if (!admin) return;
  const n = await db.notification.findUnique({ where: { id }, select: { title: true, body: true, audience: true } });
  if (!n) return;
  await db.notification.delete({ where: { id } }); // получатели удаляются каскадом
  await logAdmin(admin.id, "Уведомление удалено", "notification", id, `${n.title} (${n.audience}): ${n.body.slice(0, 200)}`);
  refresh();
}

// ---------- Сотрудник в точку ----------

export type AddMemberState = {
  error?: string;
  created?: { name: string; login: string; password: string };
  invited?: boolean;
  /** Кого пригласили (для «Приглашение отправлено: …») */
  invitedName?: string;
};

/**
 * Админ добавляет человека в точку (когда владелец просит). Новый логин — аккаунт с временным паролем.
 * Существующий человек — только приглашением: без его согласия в чужую точку не добавляем (TZ 2.3).
 */
export async function adminAddMemberAction(orgId: string, _prev: AddMemberState, fd: FormData): Promise<AddMemberState> {
  const t = await getT();
  const admin = await adminOrNull();
  if (!admin) return forbidden();
  const name = text(fd, "name");
  const login = normalizeLogin(text(fd, "login"));
  const role: Role | null = fd.get("role") === "MANAGER" ? "MANAGER" : fd.get("role") === "MASTER" ? "MASTER" : null;
  const title = normalizeTitle(fd.get("title"));
  const inviteOnly = fd.get("mode") === "invite";
  if (!role) return { error: t.common.error };
  if (!LOGIN_RE.test(login)) return { error: t.team.invalidLogin };
  const org = await db.organization.findUnique({ where: { id: orgId }, select: { name: true } });
  if (!org) return { error: t.common.error };

  // «Пригласить по логину» (TZ 12д Е2) — и прежнее: «новый человек» с уже занятым логином тоже уходит приглашением
  const existing = await db.user.findUnique({ where: { login }, select: { id: true } });
  if (existing || inviteOnly) {
    const r = await inviteToOrg(t, { orgId, login, role, title, invitedById: admin.id, invitedByName: admin.name });
    if (r.error) return { error: r.error };
    await logAdmin(admin.id, "Приглашение в точку", "org", orgId, `${org.name} ← ${r.name} @${login} (${t.roles[role]})`);
    refresh();
    return { invited: true, invitedName: r.name };
  }

  if (!name) return { error: t.team.invalidName };
  const password = chosenPassword(fd.get("tempPassword"));
  if (!password) return { error: t.password.tooShort(PASSWORD_MIN_LENGTH) };
  const user = await db.user.create({
    data: {
      login,
      name,
      passwordHash: await hashPassword(password),
      mustChangePassword: true,
      lastOrganizationId: orgId,
      memberships: { create: { organizationId: orgId, role, title } },
    },
  });
  await logAdmin(admin.id, "Добавлен сотрудник", "user", user.id, `${org.name} ← ${name} @${login} (${t.roles[role]})`);
  refresh();
  return { created: { name, login, password } };
}

// ---------- Жалобы и предложения ----------

export type FeedbackReplyState = { error?: string; ok?: boolean };
const FEEDBACK_STATUSES = ["NEW", "ACCEPTED", "DONE", "REJECTED"] as const;

/** Статус и ответ. Новый или изменённый ответ уходит автору в колокольчик. */
export async function updateFeedbackAction(id: string, _prev: FeedbackReplyState, fd: FormData): Promise<FeedbackReplyState> {
  const t = await getT();
  const admin = await adminOrNull();
  if (!admin) return forbidden();
  const status = FEEDBACK_STATUSES.find((s) => s === fd.get("status"));
  if (!status) return { error: t.common.error };
  const reply = text(fd, "reply").slice(0, NOTIFY_BODY_MAX) || null;
  const old = await db.feedback.findUnique({ where: { id }, select: { reply: true, userId: true, user: { select: { name: true } } } });
  if (!old) return { error: t.common.error };

  const replyChanged = !!reply && reply !== old.reply;
  await db.$transaction([
    db.feedback.update({
      where: { id },
      data: { status, reply, ...(replyChanged ? { repliedAt: new Date(), repliedById: admin.id } : {}) },
    }),
    ...(replyChanged
      ? [
          db.notification.create({
            data: {
              title: t.feedback.replyNotifyTitle,
              body: reply ?? "",
              audience: `${t.admin.nav.feedback}: ${old.user.name}`,
              createdById: admin.id,
              recipients: { create: { userId: old.userId } },
            },
          }),
        ]
      : []),
  ]);
  await logAdmin(admin.id, "Отзыв", "feedback", id, `${old.user.name}: ${t.feedback.status[status]}${replyChanged ? " + ответ" : ""}`);
  refresh();
  return { ok: true };
}

// ---------- Выплаты (TZ 12д Г5) ----------

/** Админ правит любую выплату, в т. ч. подтверждённую. Сотруднику и владельцу — уведомление. */
export async function adminEditPayoutAction(payoutId: string, _prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const t = await getT();
  const admin = await adminOrNull();
  if (!admin) return forbidden();
  const before = await db.payout.findUnique({ where: { id: payoutId }, select: { amount: true, currency: true, user: { select: { name: true } } } });
  const r = await editPayout(t, payoutId, { id: admin.id, name: admin.name, isAdmin: true }, fd);
  if (r.ok && before) {
    const after = await db.payout.findUnique({ where: { id: payoutId }, select: { amount: true, currency: true } });
    await logAdmin(
      admin.id,
      "Выплата изменена",
      "payout",
      payoutId,
      `${before.user.name}: ${formatMoney(before.amount, before.currency)} → ${after ? formatMoney(after.amount, after.currency) : "?"}`,
    );
    refresh();
  }
  return r;
}

export async function adminDeletePayoutAction(payoutId: string): Promise<ActionResult> {
  const t = await getT();
  const admin = await adminOrNull();
  if (!admin) return forbidden();
  const before = await db.payout.findUnique({ where: { id: payoutId }, select: { amount: true, currency: true, user: { select: { name: true } } } });
  const r = await deletePayout(t, payoutId, { id: admin.id, name: admin.name, isAdmin: true });
  if (r.ok && before) {
    await logAdmin(admin.id, "Выплата удалена", "payout", payoutId, `${before.user.name}: ${formatMoney(before.amount, before.currency)}`);
    refresh();
  }
  return r;
}
