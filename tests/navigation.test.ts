import { describe, expect, it } from "vitest";
import { DEPARTMENTS, getPerms } from "@/lib/rbac";
import { NAV_GROUPS, quickLinksFor } from "@/lib/navigation";

type Perms = ReturnType<typeof getPerms>;

/**
 * The lock each page enforces on the server (its redirect check), copied from app/(app)/<route>/page.tsx.
 * A sidebar or shortcut link must be shown exactly when this lets the person in.
 */
const PAGE_GUARDS: Record<string, (p: Perms) => boolean> = {
  "/dashboard": () => true,
  "/leads": () => true,
  "/projects": () => true,
  "/sales-targets": (p) => p.canManageSalesTargets,
  "/client-portal": () => true,
  "/archive": () => true,
  "/finance": (p) => p.canSeeFinance,
  "/outflow": () => true,
  "/procurement": () => true,
  "/vendors": () => true,
  "/payroll": (p) => p.canManagePayroll,
  "/my-space": () => true,
  "/leave": () => true,
  "/appraisals": (p) => p.canHodApproveAppraisal || p.canManageAppraisals,
  "/onboarding": (p) => p.canManageOnboarding,
  "/hr": (p) => p.canManageHr,
  "/activity": (p) => p.canSeeAllActivity,
  "/documents": () => true,
  "/reports": (p) => p.canSeeReports,
  "/audit": (p) => p.canSeeAudit,
  "/users": (p) => p.canManageUsers,
  "/permissions": (p) => p.canManageUsers,
  "/settings": () => true,
};

const ROLES = ["Founder", "Department Head", "Staff", "Executive"];
const PEOPLE = ROLES.flatMap((role) =>
  [...DEPARTMENTS, "", "Sales", "Marketing", "Information Technology", "Human Resources"].map((department) => ({
    id: "u",
    username: "u",
    fullName: "Test",
    role,
    department,
  })),
);

const allLinks = NAV_GROUPS.flatMap((g) => g.links);

describe("navigation matches page access", () => {
  it("every menu link has a known page lock", () => {
    for (const l of allLinks) expect(PAGE_GUARDS[l.href], l.href).toBeTypeOf("function");
  });

  it("shows a menu link exactly when the page lets the person in", () => {
    for (const person of PEOPLE) {
      const perms = getPerms(person);
      for (const l of allLinks) {
        expect(l.show(perms), `${person.role} / ${person.department || "(none)"} on ${l.href}`).toBe(
          PAGE_GUARDS[l.href](perms),
        );
      }
    }
  });

  it("only offers shortcuts to pages the person can open", () => {
    for (const person of PEOPLE) {
      const perms = getPerms(person);
      for (const q of quickLinksFor(perms)) {
        const guard = PAGE_GUARDS[q.href];
        expect(guard, q.href).toBeTypeOf("function");
        expect(guard(perms), `${person.role} / ${person.department || "(none)"} shortcut ${q.href}`).toBe(true);
      }
    }
  });

  it("keeps restricted pages out of a regular staff member's menu", () => {
    const staff = getPerms({ id: "u", username: "u", fullName: "T", role: "Staff", department: "Design" });
    const shown = allLinks.filter((l) => l.show(staff)).map((l) => l.href);
    for (const href of ["/finance", "/payroll", "/hr", "/audit", "/users", "/permissions", "/activity", "/appraisals", "/onboarding", "/reports", "/sales-targets"]) {
      expect(shown).not.toContain(href);
    }
  });
});
