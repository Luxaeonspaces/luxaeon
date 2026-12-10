import type { getPerms } from "@/lib/rbac";

/**
 * Who sees which link. Each rule must match the lock on the page itself (its redirect check),
 * so nobody is shown a link that would only bounce them. tests/navigation.test.ts holds the two together.
 */
export type NavPerms = Partial<ReturnType<typeof getPerms>>;
export type NavLink = { href: string; label: string; show: (p: NavPerms) => boolean };
export type NavGroup = { label: string | null; links: NavLink[] };

const all = () => true;

// Grouped by the job a person is doing, so 24 destinations read as six short lists.
export const NAV_GROUPS: NavGroup[] = [
  {
    label: null,
    links: [{ href: "/dashboard", label: "Dashboard", show: all }],
  },
  {
    label: "Clients and projects",
    links: [
      { href: "/leads", label: "Leads & sales", show: all },
      { href: "/projects", label: "Projects", show: all },
      { href: "/sales-targets", label: "Sales targets", show: (p) => !!(p.canManageSalesTargets) },
      { href: "/client-portal", label: "Client portal", show: all },
      { href: "/archive", label: "Project archive", show: all },
    ],
  },
  {
    label: "Money",
    links: [
      { href: "/finance", label: "Finance & cashflow", show: (p) => !!(p.canSeeFinance) },
      { href: "/outflow", label: "Outflow approvals", show: all },
      { href: "/procurement", label: "Procurement", show: all },
      { href: "/vendors", label: "Vendors", show: all },
      { href: "/payroll", label: "Payroll", show: (p) => !!(p.canManagePayroll) },
    ],
  },
  {
    label: "People",
    links: [
      { href: "/my-space", label: "My employee space", show: all },
      { href: "/leave", label: "Leave requests", show: all },
      // The page only serves reviewers (heads, HR, Founder); self-appraisal is switched off for now
      { href: "/appraisals", label: "Appraisals", show: (p) => !!(p.canHodApproveAppraisal || p.canManageAppraisals) },
      { href: "/onboarding", label: "Employee onboarding", show: (p) => !!(p.canManageOnboarding) },
      { href: "/hr", label: "HR & profiles", show: (p) => !!(p.canManageHr) },
      { href: "/activity", label: "Team activity", show: (p) => !!(p.canSeeAllActivity) },
    ],
  },
  {
    label: "Records",
    links: [
      { href: "/documents", label: "Documents & templates", show: all },
      { href: "/reports", label: "Reports", show: (p) => !!(p.canSeeReports) },
      { href: "/audit", label: "Audit logs", show: (p) => !!(p.canSeeAudit) },
    ],
  },
  {
    label: "Admin",
    links: [
      { href: "/users", label: "User management", show: (p) => !!(p.canManageUsers) },
      { href: "/permissions", label: "Role permissions", show: (p) => !!(p.canManageUsers) },
      { href: "/settings", label: "Settings", show: all },
    ],
  },
];

// Shortcuts in the top bar: up to three, picked by what this person does most.
export function quickLinksFor(perms: NavPerms): { href: string; label: string }[] {
  const picks: { href: string; label: string }[] = [];
  const add = (cond: unknown, href: string, label: string) => {
    if (cond && picks.length < 3 && !picks.some((p) => p.href === href)) picks.push({ href, label });
  };
  add(perms.isFounder, "/outflow", "Approvals");
  add(perms.canSeeFinance, "/finance", "Finance");
  add(perms.isSales, "/leads", "Leads");
  add(perms.canManageHr, "/hr", "HR");
  add(perms.canManagePayroll, "/payroll", "Payroll");
  add(perms.canProcessProcurement, "/procurement", "Procurement");
  add(true, "/projects", "Projects");
  add(true, "/leave", "Leave");
  add(true, "/documents", "Documents");
  return picks;
}
