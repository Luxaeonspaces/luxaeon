import { prisma } from "@/lib/prisma";
import type { getPerms } from "@/lib/rbac";
import { formatCount, formatNaira } from "@/lib/format";
import { SectionError } from "./Panel";

type Perms = ReturnType<typeof getPerms>;

function Figure({ label, value, tone }: { label: string; value: string; tone?: "warn" | "loss" }) {
  const color = tone === "loss" ? "text-[var(--color-error)]" : tone === "warn" ? "text-burgundy" : "text-ink";
  return (
    <div className="min-w-0 border-rule py-1 md:border-l md:pl-6 md:first:border-l-0 md:first:pl-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`mt-1.5 truncate font-display text-[2rem] font-semibold leading-none tracking-[-0.01em] [word-spacing:0.06em] tabular-nums ${color}`}>{value}</dd>
    </div>
  );
}

/** The day's numbers as one quiet row, and cashflow with how much of income has gone out. */
export default async function Figures({ perms }: { perms: Perms }) {
  let data;
  try {
    data = await Promise.all([
      prisma.lead.count(),
      prisma.project.count({ where: { status: "Active" } }),
      prisma.project.aggregate({ _sum: { amountPaid: true } }),
      prisma.outflowRequest.count({
        where: { status: { in: ["Pending Department", "Pending Founder"] } },
      }),
      perms.canSeeFinance
        ? prisma.transaction.aggregate({ where: { type: "Income" }, _sum: { amount: true } })
        : null,
      perms.canSeeFinance
        ? prisma.transaction.aggregate({ where: { type: "Expense" }, _sum: { amount: true } })
        : null,
    ]);
  } catch (err) {
    console.error("Dashboard figures failed", err);
    return <SectionError title="Today's figures" />;
  }

  const [leads, active, paid, pending, income, expense] = data;
  const fees = paid._sum.amountPaid || 0;
  const inc = income?._sum.amount || 0;
  const exp = expense?._sum.amount || 0;
  const net = inc - exp;
  const spentShare = inc > 0 ? Math.min(100, Math.round((exp / inc) * 100)) : exp > 0 ? 100 : 0;

  return (
    <div>
      <section className="border-b border-rule-strong py-6" aria-label="Today's figures">
        <dl className={`grid grid-cols-2 gap-x-6 gap-y-5 ${perms.canSeeFees ? "md:grid-cols-4" : "md:grid-cols-3"}`}>
          <Figure label="Leads" value={formatCount(leads)} />
          <Figure label="Active projects" value={formatCount(active)} />
          {perms.canSeeFees && <Figure label="Fees collected" value={formatNaira(fees)} />}
          <Figure label="Awaiting approval" value={formatCount(pending)} tone={pending > 0 ? "warn" : undefined} />
        </dl>
        {!perms.canSeeFees && <p className="mt-4 text-sm text-muted">Fee figures are visible to Finance and the Founder.</p>}
      </section>

      {perms.canSeeFinance && (
        <section className="border-b border-rule-strong py-7" aria-label="Cashflow">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold leading-tight tracking-[-0.01em] [word-spacing:0.06em] text-ink">Cashflow</h2>
            <p className="text-sm text-muted">All recorded transactions</p>
          </div>
          <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-3">
            <Figure label="Income" value={formatNaira(inc)} />
            <Figure label="Expenses" value={formatNaira(exp)} />
            <Figure label="Net" value={formatNaira(net)} tone={net < 0 ? "loss" : undefined} />
          </dl>
          <div className="mt-5">
            <div className="h-1.5 overflow-hidden bg-rule" role="img" aria-label={`Expenses are ${spentShare}% of income`}>
              <div
                className={`h-full ${spentShare >= 100 ? "bg-[var(--color-error)]" : "bg-burgundy"}`}
                style={{ width: `${spentShare}%` }}
              />
            </div>
            <p className="mt-2 text-sm text-muted">
              {inc > 0 ? `${spentShare}% of income has gone out as expenses.` : "No income recorded yet."}
            </p>
          </div>
        </section>
      )}
    </div>
  );
}

