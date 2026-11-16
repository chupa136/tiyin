import { describe, expect, it } from "vitest";
import {
  assignableRoles,
  canChangeRole,
  canCreateReport,
  canEditReport,
  canManageMember,
  canResetPassword,
  canRestoreReport,
  canViewOrg,
  canViewReport,
  type Actor,
  type ReportForAccess,
} from "./permissions";

const A = "orgA";
const B = "orgB";
const TODAY = "2026-11-16";

const owner: Actor = {
  userId: "owner",
  isAdmin: false,
  memberships: [
    { organizationId: A, role: "OWNER", active: true },
    { organizationId: B, role: "OWNER", active: true },
  ],
};
const manager: Actor = { userId: "mgr", isAdmin: false, memberships: [{ organizationId: A, role: "MANAGER", active: true }] };
const master: Actor = { userId: "m1", isAdmin: false, memberships: [{ organizationId: A, role: "MASTER", active: true }] };
const formerMaster: Actor = { userId: "m9", isAdmin: false, memberships: [{ organizationId: A, role: "MASTER", active: false }] };

const report = (over: Partial<ReportForAccess> = {}): ReportForAccess => ({
  organizationId: A,
  masterId: "m1",
  createdById: "m1",
  businessDay: TODAY,
  deleted: false,
  ...over,
});

describe("просмотр точки", () => {
  it("руководство видит, мастер — нет, чужая точка — нет", () => {
    expect(canViewOrg(owner, A)).toBe(true);
    expect(canViewOrg(manager, A)).toBe(true);
    expect(canViewOrg(manager, B)).toBe(false);
    expect(canViewOrg(master, A)).toBe(false);
  });

  it("мастер видит свой отчёт, но не чужой", () => {
    expect(canViewReport(master, report())).toBe(true);
    expect(canViewReport(master, report({ masterId: "m2", createdById: "m2" }))).toBe(false);
    expect(canViewReport(manager, report({ organizationId: B }))).toBe(false);
  });
});

describe("создание отчёта", () => {
  it("свой — любой активный участник", () => {
    expect(canCreateReport(master, A, "m1", "MASTER")).toBe(true);
    expect(canCreateReport(manager, A, "mgr", "MANAGER")).toBe(true);
    expect(canCreateReport(formerMaster, A, "m9", "MASTER")).toBe(false);
    expect(canCreateReport(master, B, "m1", null)).toBe(false);
  });

  it("за другого — только руководство и только за подчинённых", () => {
    expect(canCreateReport(manager, A, "m1", "MASTER")).toBe(true);
    expect(canCreateReport(manager, A, "owner", "OWNER")).toBe(false);
    expect(canCreateReport(owner, A, "mgr", "MANAGER")).toBe(true);
    expect(canCreateReport(master, A, "m2", "MASTER")).toBe(false);
    expect(canCreateReport(manager, A, "stranger", null)).toBe(false);
  });
});

describe("правка отчёта", () => {
  it("мастер: только свой, сегодня, созданный им самим", () => {
    expect(canEditReport(master, report(), TODAY, "MASTER")).toBe(true);
    expect(canEditReport(master, report({ businessDay: "2026-11-15" }), TODAY, "MASTER")).toBe(false);
    expect(canEditReport(master, report({ createdById: "mgr" }), TODAY, "MASTER")).toBe(false);
    expect(canEditReport(master, report({ masterId: "m2", createdById: "m2" }), TODAY, "MASTER")).toBe(false);
    expect(canEditReport(master, report({ deleted: true }), TODAY, "MASTER")).toBe(false);
  });

  it("управляющий: мастеров своей точки в любой день, но не владельца и не чужую точку", () => {
    expect(canEditReport(manager, report({ businessDay: "2020-01-01" }), TODAY, "MASTER")).toBe(true);
    expect(canEditReport(manager, report({ masterId: "m9", createdById: "m9" }), TODAY, null)).toBe(true);
    expect(canEditReport(manager, report({ masterId: "owner", createdById: "owner" }), TODAY, "OWNER")).toBe(false);
    expect(canEditReport(manager, report({ organizationId: B }), TODAY, "MASTER")).toBe(false);
  });

  it("владелец: всё в своих точках", () => {
    expect(canEditReport(owner, report({ masterId: "mgr" }), TODAY, "MANAGER")).toBe(true);
  });

  it("восстановление — только руководство", () => {
    expect(canRestoreReport(manager, report({ deleted: true }), "MASTER")).toBe(true);
    expect(canRestoreReport(master, report({ deleted: true }), "MASTER")).toBe(false);
  });
});

describe("сброс пароля", () => {
  it("только сотруднику, который работает исключительно в этом бизнесе", () => {
    expect(canResetPassword(manager, A, "MASTER", "biz1", ["biz1"])).toBe(true);
    expect(canResetPassword(manager, A, "MASTER", "biz1", ["biz1", "biz1"])).toBe(true);
    expect(canResetPassword(manager, A, "MASTER", "biz1", ["biz1", "biz2"])).toBe(false);
    expect(canResetPassword(owner, A, "MANAGER", "biz1", ["biz2", "biz1"])).toBe(false);
    expect(canResetPassword(manager, A, "MANAGER", "biz1", ["biz1"])).toBe(false);
  });
});

describe("управление сотрудниками", () => {
  it("владелец — управляющих и мастеров, управляющий — только мастеров", () => {
    expect(assignableRoles(owner, A)).toEqual(["MANAGER", "MASTER"]);
    expect(assignableRoles(manager, A)).toEqual(["MASTER"]);
    expect(assignableRoles(master, A)).toEqual([]);
    expect(canManageMember(manager, B, "MASTER")).toBe(false);
    expect(canManageMember(owner, A, "OWNER")).toBe(false);
  });
});

describe("canChangeRole", () => {
  const as = (role: "OWNER" | "MANAGER" | "MASTER") => ({ userId: "a", isAdmin: false, memberships: [{ organizationId: "o1", role, active: true }] });
  it("владелец меняет управляющего ↔ мастера", () => {
    expect(canChangeRole(as("OWNER"), "o1", "MASTER", "MANAGER")).toBe(true);
    expect(canChangeRole(as("OWNER"), "o1", "MANAGER", "MASTER")).toBe(true);
  });
  it("управляющий и мастер — нет; владельца не трогаем; в чужой точке — нет", () => {
    expect(canChangeRole(as("MANAGER"), "o1", "MASTER", "MANAGER")).toBe(false);
    expect(canChangeRole(as("MASTER"), "o1", "MASTER", "MANAGER")).toBe(false);
    expect(canChangeRole(as("OWNER"), "o1", "OWNER", "MANAGER")).toBe(false);
    expect(canChangeRole(as("OWNER"), "o1", "MASTER", "OWNER")).toBe(false);
    expect(canChangeRole(as("OWNER"), "o2", "MASTER", "MANAGER")).toBe(false);
  });
});
