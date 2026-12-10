import Link from "next/link";
import { prisma } from "@/lib/prisma";
import type { getPerms } from "@/lib/rbac";
import { formatNaira, formatShortDate } from "@/lib/format";
import { approvalStepsFor, STEP_HREF, type ApprovalStep } from "@/lib/waitingOnMe";
import { LEAVE_TYPES } from "../../leave/components/leave-types";
import { EmptyState, Panel, SectionError } from "./Panel";

type Perms = ReturnType<typeof getPerms>;

type Item = {
  key: string;
  kind: ApprovalStep["kind"];
  who: string;
  what: string;
  since: Date;
};

const KIND_LABEL: Record<ApprovalStep["kind"], string> = {
  leave: "Leave",
  procurement: "Procurement",
  appraisal: "Appraisal",
};

const LIMIT = 8;

const LEAVE_LABELS: Record<string, { label: string }> = LEAVE_TYPES;
const leaveLabel = (type: string | null) => (type && LEAVE_LABELS[type] ? `${LEAVE_LABELS[type].label}, ` : "");

async function itemsFor(step: ApprovalStep, userId: string, department: string | null | undefined): Promise<Item[]> {
  // A department step with no department on the account has nobody to show.
  if (step.scope === "department" && !department) return [];
  const dept = step.scope === "department" ? { department: department ?? undefined } : {};

  if (step.kind === "leave") {
    const rows = await prisma.leaveRequest.findMany({
      where: { status: step.status, userId: { not: userId }, ...dept },
      orderBy: { updatedAt: "asc" },
      take: LIMIT,
      select: { id: true, employeeName: true, days: true, leaveType: true, startDate: true, updatedAt: true },
    });
    return rows.map((r) => ({
      key: `leave-${r.id}`,
      kind: "leave",
      who: r.employeeName,
      what: `${leaveLabel(r.leaveType)}${r.days} ${r.days === 1 ? "day" : "days"} from ${formatShortDate(r.startDate)}`,
      since: r.updatedAt,
    }));
  }

  if (step.kind === "procurement") {
    const rows = await prisma.procurementRequest.findMany({
      where: { status: step.status },
      orderBy: { updatedAt: "asc" },
      take: LIMIT,
      select: { id: true, title: true, requestedBy: true, estimatedCost: true, updatedAt: true },
    });
    return rows.map((r) => ({
      key: `procurement-${r.id}`,
      kind: "procurement",
      who: r.requestedBy,
      what: `${r.title}, ${formatNaira(r.estimatedCost)}`,
      since: r.updatedAt,
    }));
  }

  const rows = await prisma.appraisal.findMany({
    where: { status: step.status, userId: { not: userId }, ...dept },
    orderBy: { updatedAt: "asc" },
    take: LIMIT,
    select: { id: true, employeeName: true, period: true, updatedAt: true },
  });
  return rows.map((r) => ({
    key: `appraisal-${r.id}`,
    kind: "appraisal",
    who: r.employeeName,
    what: r.period,
    since: r.updatedAt,
  }));
}

/**
 * Leave, procurement and appraisals sitting at a step that is this person's job.
 * Rendered only for people who hold such a step; everyone else never sees the panel.
 */
export default async function WaitingOnMe({
  userId,
  department,
  perms,
}: {
  userId: string;
  department?: string | null;
  perms: Perms;
}) {
  const steps = approvalStepsFor(perms);
  if (steps.length === 0) return null;

  let items: Item[];
  try {
    const lists = await Promise.all(steps.map((s) => itemsFor(s, userId, department)));
    items = lists.flat().sort((a, b) => a.since.getTime() - b.since.getTime());
  } catch (err) {
    console.error("Dashboard waiting-on-me failed", err);
    return <SectionError title="Waiting on me" />;
  }

  const shown = items.slice(0, LIMIT);
  const kinds = Array.from(new Set(steps.map((s) => s.kind)));

  return (
    <Panel
      title="Waiting on me"
      note={items.length > 0 ? `${items.length}${items.length >= LIMIT ? "+" : ""} for you to decide, oldest first` : undefined}
    >
      {shown.length === 0 ? (
        <EmptyState
          title="Nothing needs your decision."
          body={`Requests reach this list when they get to your step: ${kinds.map((k) => KIND_LABEL[k].toLowerCase()).join(", ")}.`}
        />
      ) : (
        <ul className="border-t border-rule-strong" aria-label="Requests waiting on your decision">
          {shown.map((item) => (
            <li key={item.key} className="border-b border-rule last:border-b-0">
              <Link
                href={STEP_HREF[item.kind]}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-0.5 py-3 text-sm transition-colors duration-[var(--dur-micro)] hover:bg-paper-2"
              >
                <span className="min-w-0 truncate font-medium text-ink">{item.who}</span>
                <span className="text-xs text-muted">{KIND_LABEL[item.kind]}</span>
                <span className="min-w-0 truncate text-ink-2">{item.what}</span>
                <span className="text-xs tabular-nums text-muted">{formatShortDate(item.since)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
