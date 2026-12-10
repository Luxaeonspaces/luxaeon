import { prisma } from "@/lib/prisma";
import { PROJECT_STAGES } from "@/lib/rbac";
import { EmptyState, Panel, SectionError } from "./Panel";

/** Active projects by stage, in the order work actually moves. */
/** canCreate: only people who may create projects are offered the button. */
export default async function StagePipeline({ canCreate }: { canCreate: boolean }) {
  let groups;
  try {
    groups = await prisma.project.groupBy({
      by: ["stage"],
      where: { status: "Active" },
      _count: true,
    });
  } catch (err) {
    console.error("Dashboard stages failed", err);
    return <SectionError title="Projects by stage" />;
  }

  const counts = new Map(groups.map((g) => [g.stage, g._count]));
  const known: readonly string[] = PROJECT_STAGES;
  const rows = [
    ...PROJECT_STAGES.filter((s) => counts.has(s)).map((s) => ({ stage: s, count: counts.get(s) ?? 0 })),
    ...groups.filter((g) => !known.includes(g.stage)).map((g) => ({ stage: g.stage, count: g._count })),
  ];
  const total = rows.reduce((n, r) => n + r.count, 0);
  const max = Math.max(1, ...rows.map((r) => r.count));

  return (
    <Panel
      title="Projects by stage"
      note={total > 0 ? `${total} active ${total === 1 ? "project" : "projects"}` : undefined}
      action={{ href: "/projects", label: "All projects" }}
    >
      {rows.length === 0 ? (
        <EmptyState
          title="No active projects."
          body="Once a lead becomes a project, its stage shows here from proposal to handover."
          action={canCreate ? { href: "/projects", label: "Create a project" } : undefined}
        />
      ) : (
        <ul className="space-y-3 px-0 pt-1" aria-label="Active projects per stage">
          {rows.map((r) => (
            <li key={r.stage} className="grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm">
              <span className="truncate text-ink-2">{r.stage}</span>
              <span className="h-1.5 overflow-hidden bg-rule" aria-hidden="true">
                <span
                  className="block h-full bg-burgundy"
                  style={{ width: `${Math.max(6, Math.round((r.count / max) * 100))}%` }}
                />
              </span>
              <span className="text-right font-medium tabular-nums text-ink">{r.count}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
