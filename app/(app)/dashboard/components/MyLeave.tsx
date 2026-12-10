import { prisma } from "@/lib/prisma";
import { formatShortDate } from "@/lib/format";
import { getAllLeaveBalances } from "../../leave/components/leave-data";
import { LEAVE_TYPES } from "../../leave/components/leave-types";
import { Panel, SectionError } from "./Panel";

type Balance = { key: string; label: string; maxDays: number; used: number; balance: number };

const LEAVE_LABELS: Record<string, { label: string }> = LEAVE_TYPES;

const STATUS_LABEL: Record<string, string> = {
  "Pending HOD": "With your head of department",
  "Pending HR": "With HR",
  Approved: "Approved",
};

const plural = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

/** The signed-in person's own leave: days left this year, and what is in flight or coming up. */
export default async function MyLeave({ userId }: { userId: string }) {
  const year = new Date().getFullYear();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

  let leaves;
  try {
    leaves = await prisma.leaveRequest.findMany({
      where: { userId, year },
      orderBy: { startDate: "asc" },
      select: { id: true, leaveType: true, days: true, status: true, startDate: true, endDate: true, year: true },
    });
  } catch (err) {
    console.error("Dashboard my leave failed", err);
    return <SectionError title="My leave" />;
  }

  const balances: Balance[] = getAllLeaveBalances(leaves, year);
  const annual = balances.find((b) => b.key === "ANNUAL");
  const others = balances.filter((b) => b.key !== "ANNUAL");

  // In flight, or approved and not yet over: the things worth seeing at a glance.
  const upcoming = leaves
    .filter((l) => l.status === "Pending HOD" || l.status === "Pending HR" || (l.status === "Approved" && l.endDate >= today))
    .slice(0, 3);

  return (
    <Panel title="My leave" note={`${year} entitlement`} action={{ href: "/my-space", label: "Request leave" }}>
      {annual && (
        <div className="border-t border-rule-strong pt-4">
          <p className="text-sm text-muted">Annual leave left</p>
          <p className="mt-1 font-display text-[2.6rem] font-semibold leading-none tabular-nums text-ink">
            {annual.balance}
            <span className="ml-2 font-sans text-base font-normal text-muted">of {annual.maxDays} days</span>
          </p>
          <span className="mt-3 block h-1.5 overflow-hidden bg-rule" aria-hidden="true">
            <span
              className="block h-full bg-burgundy"
              style={{ width: `${Math.min(100, Math.round((annual.used / Math.max(1, annual.maxDays)) * 100))}%` }}
            />
          </span>
        </div>
      )}

      <dl className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 text-sm">
        {others.map((b) => (
          <div key={b.key} className="contents">
            <dt className="truncate text-ink-2">{b.label}</dt>
            <dd className="text-right tabular-nums text-ink">
              {b.balance}
              <span className="text-muted"> / {b.maxDays}</span>
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-6 border-t border-rule pt-4">
        {upcoming.length === 0 ? (
          <p className="text-sm text-muted">No leave pending or booked. Requests you make show their progress here.</p>
        ) : (
          <ul className="space-y-3" aria-label="Your pending and upcoming leave">
            {upcoming.map((l) => (
              <li key={l.id} className="text-sm">
                <span className="block font-medium text-ink">
                  {(l.leaveType && LEAVE_LABELS[l.leaveType]?.label) || "Leave"}, {plural(l.days)}
                </span>
                <span className="block text-muted">
                  {formatShortDate(l.startDate)} to {formatShortDate(l.endDate)}. {STATUS_LABEL[l.status] ?? l.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}
