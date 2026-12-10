/**
 * Which approval steps belong to the signed-in person, for the dashboard's "Waiting on me".
 *
 * Each step lists the person whose job that step is, not everyone the server action would let act.
 * The Founder can act at a head of department's step, for example, but it is not waiting on them.
 * Outflows are left out: the dashboard already shows them in "Waiting on approval".
 */

export type StepPerms = {
  isFounder?: boolean;
  isHod?: boolean;
  isHr?: boolean;
  isHeadOfProcurement?: boolean;
  isHeadOfFinance?: boolean;
};

export type ApprovalStep =
  | { kind: "leave"; status: "Pending HOD"; scope: "department" }
  | { kind: "leave"; status: "Pending HR"; scope: "all" }
  | { kind: "procurement"; status: "Pending Procurement HOD" | "Pending Founder" | "Pending Finance"; scope: "all" }
  | { kind: "appraisal"; status: "Self Submitted"; scope: "department" }
  | { kind: "appraisal"; status: "HOD Approved" | "HR Approved"; scope: "all" };

export const STEP_HREF: Record<ApprovalStep["kind"], string> = {
  leave: "/leave",
  procurement: "/procurement",
  appraisal: "/appraisals",
};

export function approvalStepsFor(p: StepPerms): ApprovalStep[] {
  const steps: ApprovalStep[] = [];
  const hodNotFounder = !!p.isHod && !p.isFounder;

  if (hodNotFounder) steps.push({ kind: "leave", status: "Pending HOD", scope: "department" });
  if (p.isHr) steps.push({ kind: "leave", status: "Pending HR", scope: "all" });

  if (p.isHeadOfProcurement) steps.push({ kind: "procurement", status: "Pending Procurement HOD", scope: "all" });
  if (p.isFounder) steps.push({ kind: "procurement", status: "Pending Founder", scope: "all" });
  if (p.isHeadOfFinance) steps.push({ kind: "procurement", status: "Pending Finance", scope: "all" });

  if (hodNotFounder) steps.push({ kind: "appraisal", status: "Self Submitted", scope: "department" });
  if (p.isHr) steps.push({ kind: "appraisal", status: "HOD Approved", scope: "all" });
  if (p.isFounder) steps.push({ kind: "appraisal", status: "HR Approved", scope: "all" });

  return steps;
}
