import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatShortDate } from "@/lib/format";
import { EmptyState, Panel, SectionError } from "./Panel";

/** The eight most recently touched active projects. */
export default async function ActiveProjects({ canCreate }: { canCreate: boolean }) {
  let projects;
  try {
    projects = await prisma.project.findMany({
      where: { status: "Active" },
      orderBy: { updatedAt: "desc" },
      take: 8,
      select: { id: true, projectCode: true, clientName: true, stage: true, createdBy: true, updatedAt: true },
    });
  } catch (err) {
    console.error("Dashboard projects failed", err);
    return <SectionError title="Active projects" />;
  }

  return (
    <Panel title="Active projects" note="Most recently updated" action={{ href: "/projects", label: "All projects" }}>
      {projects.length === 0 ? (
        <EmptyState
          title="No active projects yet."
          body="Projects you open from a won lead are tracked here with their stage."
          action={canCreate ? { href: "/projects", label: "Create a project" } : undefined}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead>
              <tr className="border-b border-rule-strong text-xs text-muted">
                <th scope="col" className="whitespace-nowrap px-0 py-2 font-medium">Project</th>
                <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">Client</th>
                <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">Stage</th>
                <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">Created by</th>
                <th scope="col" className="whitespace-nowrap px-0 py-2 text-right font-medium">Updated</th>
              </tr>
            </thead>
            <tbody>
              {projects.map((p) => (
                <tr key={p.id} className="border-b border-rule last:border-b-0 hover:bg-paper-2">
                  <td className="whitespace-nowrap px-0 py-3">
                    <Link
                      href={`/projects/${encodeURIComponent(p.projectCode)}`}
                      className="rounded-sm font-medium tabular-nums text-burgundy hover:underline"
                    >
                      {p.projectCode}
                    </Link>
                  </td>
                  <td className="max-w-[16rem] truncate px-3 py-3 text-ink">{p.clientName}</td>
                  <td className="px-3 py-3">
                    <span className="chip">{p.stage}</span>
                  </td>
                  <td className="max-w-[12rem] truncate px-3 py-3 text-muted">{p.createdBy || "Not recorded"}</td>
                  <td className="whitespace-nowrap px-0 py-3 text-right tabular-nums text-muted">
                    {formatShortDate(p.updatedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
