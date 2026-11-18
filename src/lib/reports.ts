import "server-only";
import type { Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { COMMENT_MAX_LENGTH, CURRENCY_RE, DUPLICATE_WINDOW_MINUTES, MAX_AMOUNT_MINOR } from "@/config/app";
import { businessDayOf, dayToDbDate, dbDateToDay, todayInBishkek } from "@/lib/dates";
import { db } from "@/lib/db";
import {
  canCreateReport,
  canEditReport,
  canRestoreReport,
  canViewOrg,
  type Actor,
  type ReportForAccess,
} from "@/lib/permissions";
import { isJpeg, photoRelPath, savePhoto } from "@/lib/photos";
import { isLateReport, normalizeDeviceTime, snapshotOf } from "@/lib/report-rules";

// Любое изменение отчёта — только через функции этого файла (TZ 10.2): здесь пишется история.

export class AccessError extends Error {}
export class InputError extends Error {}

/** Права из БД: активные членства пользователя. Для API, где нет getContext(). */
export async function loadActor(userId: string, isAdmin: boolean): Promise<Actor> {
  const memberships = await db.membership.findMany({
    where: { userId, active: true, organization: { archivedAt: null, business: { blockedAt: null } } },
    select: { organizationId: true, role: true, active: true },
  });
  return { userId, isAdmin, memberships };
}

/** Роль, которую человек имеет или имел в точке (ушедший управляющий остаётся управляющим для прав на его отчёты). */
async function roleEverIn(userId: string, organizationId: string): Promise<Role | null> {
  const m = await db.membership.findUnique({
    where: { userId_organizationId: { userId, organizationId } },
    select: { role: true },
  });
  return m?.role ?? null;
}

async function roleOf(userId: string, organizationId: string): Promise<Role | null> {
  const m = await db.membership.findFirst({
    where: { userId, organizationId, active: true },
    select: { role: true },
  });
  return m?.role ?? null;
}

const optionalComment = z
  .string()
  .trim()
  .max(COMMENT_MAX_LENGTH)
  .nullish()
  .transform((s) => s || null);

export const createReportSchema = z.object({
  id: z.uuid(),
  organizationId: z.string().min(1),
  masterId: z.string().min(1).optional(),
  amount: z.number().int().positive().max(MAX_AMOUNT_MINOR),
  currency: z.string().regex(CURRENCY_RE),
  paymentType: z.string().min(1),
  comment: optionalComment,
  deviceCreatedAt: z.iso.datetime({ offset: true }),
});
export type CreateReportInput = z.infer<typeof createReportSchema>;

async function assertPaymentType(code: string) {
  const pt = await db.paymentType.findFirst({ where: { code, active: true } });
  if (!pt) throw new InputError("paymentType");
}

/**
 * Создать отчёт. Идемпотентно: повторная отправка того же id возвращает существующий.
 * Возвращает created=false, если отчёт уже был.
 */
export async function createReport(actor: Actor, input: CreateReportInput) {
  const masterId = input.masterId ?? actor.userId;

  const existing = await db.report.findUnique({ where: { id: input.id } });
  if (existing) {
    // Тот же id от другого человека/в другую точку — это не повтор, а конфликт.
    if (existing.createdById !== actor.userId || existing.organizationId !== input.organizationId) {
      throw new AccessError("id conflict");
    }
    return { report: existing, created: false };
  }

  const masterRole = masterId === actor.userId ? null : await roleOf(masterId, input.organizationId);
  if (!canCreateReport(actor, input.organizationId, masterId, masterRole)) throw new AccessError("create");
  await assertPaymentType(input.paymentType);

  const received = new Date();
  const device = normalizeDeviceTime(new Date(input.deviceCreatedAt), received);
  const businessDate = dayToDbDate(businessDayOf(device));
  const window = DUPLICATE_WINDOW_MINUTES * 60_000;

  const duplicate = await db.report.findFirst({
    where: {
      organizationId: input.organizationId,
      masterId,
      businessDate,
      paymentTypeCode: input.paymentType,
      currency: input.currency,
      amount: input.amount,
      deletedAt: null,
      deviceCreatedAt: { gte: new Date(device.getTime() - window), lte: new Date(device.getTime() + window) },
    },
    select: { id: true },
    orderBy: { deviceCreatedAt: "asc" },
  });

  const report = await db.report.create({
    data: {
      id: input.id,
      organizationId: input.organizationId,
      masterId,
      createdById: actor.userId,
      amount: input.amount,
      currency: input.currency,
      paymentTypeCode: input.paymentType,
      comment: input.comment,
      deviceCreatedAt: device,
      serverReceivedAt: received,
      businessDate,
      isLate: isLateReport(device, received),
      duplicateOfId: duplicate?.id ?? null,
    },
  });
  await db.user.update({ where: { id: actor.userId }, data: { lastOrganizationId: input.organizationId } });
  return { report, created: true };
}

/** Отчёт + всё нужное для проверки прав. null — нет или нет доступа на просмотр. */
async function loadForAccess(id: string) {
  const report = await db.report.findUnique({ where: { id } });
  if (!report) return null;
  const access: ReportForAccess = {
    organizationId: report.organizationId,
    masterId: report.masterId,
    createdById: report.createdById,
    businessDay: dbDateToDay(report.businessDate),
    deleted: report.deletedAt !== null,
  };
  const masterRole = await roleEverIn(report.masterId, report.organizationId);
  return { report, access, masterRole };
}

export async function getEditPermissions(actor: Actor, id: string) {
  const loaded = await loadForAccess(id);
  if (!loaded) return { canEdit: false, canRestore: false, canDismiss: false };
  const { report, access, masterRole } = loaded;
  return {
    canEdit: !access.deleted && canEditReport(actor, access, todayInBishkek(), masterRole),
    canRestore: access.deleted && canRestoreReport(actor, access, masterRole),
    canDismiss: report.duplicateOfId !== null && !report.duplicateDismissed && canViewOrg(actor, report.organizationId),
  };
}

export const updateReportSchema = z.object({
  amount: z.number().int().positive().max(MAX_AMOUNT_MINOR),
  currency: z.string().regex(CURRENCY_RE),
  paymentType: z.string().min(1),
  comment: optionalComment,
});

async function writeRevision(
  tx: Prisma.TransactionClient,
  report: Awaited<ReturnType<typeof db.report.findUniqueOrThrow>>,
  action: "EDITED" | "DELETED" | "RESTORED",
  changedById: string,
) {
  await tx.reportRevision.create({
    data: {
      reportId: report.id,
      version: report.version,
      action,
      snapshot: snapshotOf(report),
      changedById,
    },
  });
}

export async function updateReport(actor: Actor, id: string, patch: z.infer<typeof updateReportSchema>) {
  const loaded = await loadForAccess(id);
  if (!loaded) throw new AccessError("not found");
  const { report, access, masterRole } = loaded;
  if (access.deleted || !canEditReport(actor, access, todayInBishkek(), masterRole)) throw new AccessError("edit");
  await assertPaymentType(patch.paymentType);

  const same =
    report.amount === patch.amount &&
    report.currency === patch.currency &&
    report.paymentTypeCode === patch.paymentType &&
    report.comment === patch.comment;
  if (same) return;

  await db.$transaction(async (tx) => {
    await writeRevision(tx, report, "EDITED", actor.userId);
    await tx.report.update({
      where: { id, version: report.version }, // защита от одновременной правки
      data: {
        amount: patch.amount,
        currency: patch.currency,
        paymentTypeCode: patch.paymentType,
        comment: patch.comment,
        version: { increment: 1 },
        editedAt: new Date(),
      },
    });
  });
}

export async function deleteReport(actor: Actor, id: string) {
  const loaded = await loadForAccess(id);
  if (!loaded) throw new AccessError("not found");
  const { report, access, masterRole } = loaded;
  if (access.deleted) return;
  if (!canEditReport(actor, access, todayInBishkek(), masterRole)) throw new AccessError("delete");

  await db.$transaction(async (tx) => {
    await writeRevision(tx, report, "DELETED", actor.userId);
    await tx.report.update({
      where: { id, version: report.version },
      data: { deletedAt: new Date(), deletedById: actor.userId, version: { increment: 1 } },
    });
  });
}

export async function restoreReport(actor: Actor, id: string) {
  const loaded = await loadForAccess(id);
  if (!loaded) throw new AccessError("not found");
  const { report, access, masterRole } = loaded;
  if (!access.deleted) return;
  if (!canRestoreReport(actor, access, masterRole)) throw new AccessError("restore");

  await db.$transaction(async (tx) => {
    await writeRevision(tx, report, "RESTORED", actor.userId);
    await tx.report.update({
      where: { id, version: report.version },
      data: { deletedAt: null, deletedById: null, version: { increment: 1 } },
    });
  });
}

/**
 * Можно ли прикрепить/заменить фото.
 * Первое фото — тот, кто внёс отчёт, в любой день (офлайн-отчёт с фото может дойти назавтра).
 * Замена существующего — по правилам правки.
 */
function canAttachPhoto(
  actor: Actor,
  loaded: NonNullable<Awaited<ReturnType<typeof loadForAccess>>>,
): boolean {
  const { report, access, masterRole } = loaded;
  if (access.deleted) return false;
  if (!report.photoPath && report.createdById === actor.userId && isActiveIn(actor, report.organizationId)) return true;
  return canEditReport(actor, access, todayInBishkek(), masterRole);
}

function isActiveIn(actor: Actor, organizationId: string): boolean {
  return actor.memberships.some((m) => m.organizationId === organizationId && m.active);
}

export async function canAttachPhotoTo(actor: Actor, id: string): Promise<boolean> {
  const loaded = await loadForAccess(id);
  return !!loaded && canAttachPhoto(actor, loaded);
}

export async function attachPhoto(actor: Actor, id: string, bytes: Uint8Array) {
  const loaded = await loadForAccess(id);
  if (!loaded || !canAttachPhoto(actor, loaded)) throw new AccessError("photo");
  if (!isJpeg(bytes)) throw new InputError("not jpeg");

  const { report } = loaded;
  const rel = photoRelPath(report.organizationId, report.businessDate, report.id);
  await savePhoto(rel, bytes);
  await db.report.update({ where: { id }, data: { photoPath: rel, photoUploadedAt: new Date(), photoDeletedAt: null } });
}

export async function dismissDuplicate(actor: Actor, id: string) {
  const report = await db.report.findUnique({ where: { id }, select: { organizationId: true } });
  if (!report || !canViewOrg(actor, report.organizationId)) throw new AccessError("dismiss");
  await db.report.update({ where: { id }, data: { duplicateDismissed: true } });
}
