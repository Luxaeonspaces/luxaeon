import { describe, expect, it } from "vitest";
import { getPerms, type SessionUser } from "@/lib/rbac";

const user = (role: string, department: string | null): SessionUser => ({
  id: "u1",
  username: "u",
  fullName: "Test User",
  role,
  department,
});

describe("getPerms", () => {
  it("gives the Founder full access", () => {
    const p = getPerms(user("Founder", "Executive"));
    expect(p.isFounder).toBe(true);
    expect(p.canFinalApprove).toBe(true);
    expect(p.canManageUsers).toBe(true);
    expect(p.canViewHr).toBe(true);
    expect(p.canSeeFinance).toBe(true);
  });

  it("only lets the Head of Finance disburse funds", () => {
    expect(getPerms(user("Department Head", "Finance")).canDisburseFunds).toBe(true);
    expect(getPerms(user("Staff", "Finance")).canDisburseFunds).toBe(false);
    expect(getPerms(user("Founder", "Executive")).canDisburseFunds).toBe(false);
  });

  it("keeps HR data away from ordinary staff", () => {
    const staff = getPerms(user("Staff", "Design"));
    expect(staff.canViewHr).toBe(false);
    expect(staff.canManageHr).toBe(false);
    expect(staff.canManagePayroll).toBe(false);
    expect(getPerms(user("Staff", "HR")).canViewHr).toBe(true);
  });

  it("does not give IT staff finance access", () => {
    const it = getPerms(user("Department Head", "IT"));
    expect(it.canManageUsers).toBe(true);
    expect(it.canSeeFinance).toBe(false);
  });

  it("treats a missing department as no department", () => {
    const p = getPerms(user("Staff", null));
    expect(p.isFinance).toBe(false);
    expect(p.isHr).toBe(false);
  });
});
