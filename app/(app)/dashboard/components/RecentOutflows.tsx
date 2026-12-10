import { prisma } from "@/lib/prisma";
import { formatNaira, formatShortDate } from "@/lib/format";
import { Panel, SectionError } from "./Panel";

const CHIP: Record<string, string> = {
  "Pending Department": "chip chip-warn",
  "Pending Founder": "chip chip-accent",
  "Pending Finance": "chip",
  Disbursed: "chip chip-success",
  Rejected: "chip chip-error",
  Cancelled: "chip",
};

/** Founder only: the last ten outflow requests in any state, with who signed each step. */
export default async function RecentOutflows() {
  let rows;
  try {
    rows = await prisma.outflowRequest.findMany({
      orderBy: { requestDate: "desc" },
      take: 10,
      select: {
        id: true,
        requestedBy: true,
        description: true,
        amount: true,
        status: true,
        deptApprovedBy: true,
        finalApprovedBy: true,
        requestDate: true,
      },
    });
  } catch (err) {
    console.error("Dashboard recent outflows failed", err);
    return <SectionError title="Recent outflow requests" />;
  }
  if (rows.length === 0) return null;

  return (
    <Panel
      title="Recent outflow requests"
      className="border-b border-rule-strong"
      note="Every state, with who signed each step"
      action={{ href: "/outflow", label: "Open outflow" }}
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[44rem] table-fixed text-left text-sm">
          <thead>
            <tr className="border-b border-rule-strong text-xs text-muted">
              <th scope="col" className="whitespace-nowrap px-0 py-2 font-medium">Request</th>
              <th scope="col" className="w-44 whitespace-nowrap px-3 py-2 font-medium">Status</th>
              <th scope="col" className="w-36 whitespace-nowrap px-3 py-2 font-medium">Head of dept</th>
              <th scope="col" className="w-32 whitespace-nowrap px-3 py-2 font-medium">Final</th>
              <th scope="col" className="w-24 whitespace-nowrap px-3 py-2 font-medium">Raised</th>
              <th scope="col" className="w-36 whitespace-nowrap px-0 py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id} className="border-b border-rule last:border-b-0">
                <td className="max-w-0 px-0 py-3">
                  <p className="truncate font-medium text-ink">{o.description}</p>
                  <p className="truncate text-xs text-muted">{o.requestedBy}</p>
                </td>
                <td className="px-3 py-3">
                  <span className={CHIP[o.status] ?? "chip"}>{o.status}</span>
                </td>
                <td className="max-w-[10rem] truncate px-3 py-3 text-muted">{o.deptApprovedBy || "Not yet"}</td>
                <td className="max-w-[10rem] truncate px-3 py-3 text-muted">{o.finalApprovedBy || "Not yet"}</td>
                <td className="whitespace-nowrap px-3 py-3 text-muted">{formatShortDate(o.requestDate)}</td>
                <td className="whitespace-nowrap px-0 py-3 text-right font-medium tabular-nums text-ink">
                  {formatNaira(o.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
