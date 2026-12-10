import { prisma } from "@/lib/prisma";
import type { getPerms } from "@/lib/rbac";
import { formatNaira, formatShortDate } from "@/lib/format";
import { EmptyState, Panel, SectionError } from "./Panel";

type Perms = ReturnType<typeof getPerms>;

const STATUS_CHIP: Record<string, string> = {
  "Pending Department": "chip chip-warn",
  "Pending Founder": "chip chip-accent",
  "Pending Finance": "chip",
};

const STATUS_LABEL: Record<string, string> = {
  "Pending Department": "Head of dept",
  "Pending Founder": "Founder",
  "Pending Finance": "Finance release",
};

/** The dashboard's main object: money waiting on someone's decision. */
export default async function ApprovalsQueue({
  userId,
  department,
  perms,
}: {
  userId: string;
  department?: string | null;
  perms: Perms;
}) {
  const scope = perms.isFounder ? "all" : perms.isHod && department ? "dept" : "mine";

  let rows;
  try {
    rows = await prisma.outflowRequest.findMany({
      where: {
        status: { in: ["Pending Department", "Pending Founder", "Pending Finance"] },
        ...(scope === "all" ? {} : scope === "dept" ? { department: department ?? undefined } : { requestedById: userId }),
      },
      orderBy: { requestDate: "desc" },
      take: 8,
      select: {
        id: true,
        requestedBy: true,
        description: true,
        department: true,
        amount: true,
        status: true,
        requestDate: true,
      },
    });
  } catch (err) {
    console.error("Dashboard approvals failed", err);
    return <SectionError title="Waiting on approval" />;
  }

  const note =
    scope === "all" ? "Every department" : scope === "dept" ? `${department} department` : "Requests you raised";
  const total = rows.reduce((sum, r) => sum + (r.amount || 0), 0);

  return (
    <Panel title="Waiting on approval" note={note} action={{ href: "/outflow", label: "Open outflow" }}>
      {rows.length === 0 ? (
        <EmptyState
          title="Nothing is waiting on approval."
          body="Outflow requests appear here while they move from head of department to Founder to Finance."
          action={{ href: "/outflow", label: "Raise an outflow request" }}
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] table-fixed text-left text-sm">
              <thead>
                <tr className="border-b border-rule-strong text-xs text-muted">
                  <th scope="col" className="whitespace-nowrap px-0 py-2 font-medium">Request</th>
                  <th scope="col" className="w-36 whitespace-nowrap px-3 py-2 font-medium">With</th>
                  <th scope="col" className="w-24 whitespace-nowrap px-3 py-2 font-medium">Raised</th>
                  <th scope="col" className="w-36 whitespace-nowrap px-0 py-2 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((o) => (
                  <tr key={o.id} className="border-b border-rule last:border-b-0">
                    <td className="max-w-0 px-0 py-3">
                      <p className="truncate font-medium text-ink">{o.description}</p>
                      <p className="truncate text-xs text-muted">
                        {o.requestedBy}
                        {o.department && scope === "all" ? `, ${o.department}` : ""}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <span className={STATUS_CHIP[o.status] ?? "chip"}>{STATUS_LABEL[o.status] ?? o.status}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-muted">{formatShortDate(o.requestDate)}</td>
                    <td className="whitespace-nowrap px-0 py-3 text-right font-medium tabular-nums text-ink">
                      {formatNaira(o.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-rule px-0 pt-3 text-sm">
            <span className="text-muted">
              {rows.length === 8 ? "Latest 8 shown" : `${rows.length} ${rows.length === 1 ? "request" : "requests"}`}
            </span>
            <span className="tabular-nums text-ink">
              <span className="text-muted">Total </span>
              <span className="font-semibold">{formatNaira(total)}</span>
            </span>
          </div>
        </>
      )}
    </Panel>
  );
}
