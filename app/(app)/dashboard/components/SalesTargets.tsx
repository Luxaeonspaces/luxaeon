import { prisma } from "@/lib/prisma";
import { formatNaira } from "@/lib/format";
import { EmptyState, Panel, SectionError } from "./Panel";

/** The signed-in salesperson's latest targets: revenue against target, then leads. */
export default async function SalesTargets({ userId }: { userId: string }) {
  let targets;
  try {
    targets = await prisma.salesTarget.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 3,
    });
  } catch (err) {
    console.error("Dashboard sales targets failed", err);
    return <SectionError title="Your sales targets" />;
  }

  return (
    <Panel title="Your sales targets" action={{ href: "/sales-targets", label: "Open tracker" }}>
      {targets.length === 0 ? (
        <EmptyState
          title="No targets set for you yet."
          body="Your head of department sets them under Sales targets; progress shows here."
        />
      ) : (
        <ul className="space-y-5 px-0 pt-1">
          {targets.map((t) => {
            const pct = t.targetAmount > 0 ? Math.min(100, Math.round((t.achievedAmount / t.targetAmount) * 100)) : 0;
            return (
              <li key={t.id}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-medium text-ink">{t.period}</span>
                  <span className="tabular-nums text-ink-2">{pct}%</span>
                </div>
                <div
                  className="mt-1.5 h-1.5 overflow-hidden bg-rule"
                  role="img"
                  aria-label={`${pct}% of revenue target reached`}
                >
                  <div className="h-full bg-burgundy" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-1.5 text-xs tabular-nums text-muted">
                  {formatNaira(t.achievedAmount)} of {formatNaira(t.targetAmount)}, leads {t.leadsAchieved} of{" "}
                  {t.leadsTarget}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
