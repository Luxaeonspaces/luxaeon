import { describe, expect, it } from "vitest";
import { DEPARTMENTS, getPerms } from "@/lib/rbac";
import { approvalStepsFor, STEP_HREF } from "@/lib/waitingOnMe";

type Perms = ReturnType<typeof getPerms>;

const perms = (role: string, department = "") => getPerms({ id: "u", username: "u", fullName: "U", role, department });

/** Who the server action lets act at each step (copied from the leave, procurement and appraisal actions). */
const ACTION_GUARDS: Record<string, (p: Perms) => boolean> = {
  "leave:Pending HOD": (p) => p.isFounder || p.isHod,
  "leave:Pending HR": (p) => p.canManageHr || p.isFounder,
  "procurement:Pending Procurement HOD": (p) => p.isFounder || (p.isHod && p.isProcurement),
  "procurement:Pending Founder": (p) => p.isFounder,
  "procurement:Pending Finance": (p) => p.isHeadOfFinance,
  "appraisal:Self Submitted": (p) => p.canHodApproveAppraisal,
  "appraisal:HOD Approved": (p) => p.canManageAppraisals,
  "appraisal:HR Approved": (p) => p.isFounder,
};

/** The page each item links to, and who that page lets in. */
const PAGE_GUARDS: Record<string, (p: Perms) => boolean> = {
  "/leave": () => true,
  "/procurement": () => true,
  "/appraisals": (p) => p.canHodApproveAppraisal || p.canManageAppraisals,
};

const people = ["Founder", "Department Head", "Staff", "Executive"].flatMap((role) =>
  [...DEPARTMENTS, ""].map((department) => ({ role, department, p: perms(role, department) })),
);

describe("waiting on me", () => {
  it("only lists steps the person can act on, linking to pages they can open", () => {
    for (const { role, department, p } of people) {
      for (const step of approvalStepsFor(p)) {
        const key = `${step.kind}:${step.status}`;
        expect(ACTION_GUARDS[key](p), `${role} / ${department} at ${key}`).toBe(true);
        expect(PAGE_GUARDS[STEP_HREF[step.kind]](p), `${role} / ${department} opening ${STEP_HREF[step.kind]}`).toBe(true);
      }
    }
  });

  it("gives plain staff nothing to decide", () => {
    expect(approvalStepsFor(perms("Staff", "Design"))).toEqual([]);
  });

  it("gives the Founder only their own steps, not a head of department's", () => {
    const keys = approvalStepsFor(perms("Founder")).map((s) => `${s.kind}:${s.status}`);
    expect(keys).toEqual(["procurement:Pending Founder", "appraisal:HR Approved"]);
  });

  it("scopes a head of department's leave and appraisal steps to their department", () => {
    const steps = approvalStepsFor(perms("Department Head", "Design"));
    expect(steps.map((s) => s.scope)).toEqual(["department", "department"]);
  });
});
