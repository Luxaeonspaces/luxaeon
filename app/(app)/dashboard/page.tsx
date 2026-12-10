import { Suspense } from "react";
import { requireUser } from "@/lib/session";
import { greetingForNow } from "@/lib/format";
import Figures from "./components/Figures";
import ApprovalsQueue from "./components/ApprovalsQueue";
import StagePipeline from "./components/StagePipeline";
import SalesTargets from "./components/SalesTargets";
import ActiveProjects from "./components/ActiveProjects";
import RecentOutflows from "./components/RecentOutflows";
import WaitingOnMe from "./components/WaitingOnMe";
import MyLeave from "./components/MyLeave";
import { approvalStepsFor } from "@/lib/waitingOnMe";
import { FiguresSkeleton, PanelSkeleton } from "./components/Panel";

export const metadata = { title: "Dashboard" };

const todayLabel = () =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Africa/Lagos",
  }).format(new Date());

export default async function DashboardPage() {
  const { user, perms } = await requireUser();
  const first = (user.fullName || "").split(" ")[0] || user.fullName;
  const decides = approvalStepsFor(perms).length > 0;

  return (
    <div>
      {/* Set like the website's hero: a bold capital line over a light one */}
      <header className="border-b border-rule-strong pb-7">
        <h1 className="max-w-none font-display text-[clamp(2.4rem,4.2vw,3.5rem)] font-bold uppercase leading-[1.02] tracking-[-0.015em] [word-spacing:0.12em] text-ink">
          {greetingForNow()}
          <span className="mt-1 block font-sans text-[clamp(2rem,3.6vw,3rem)] font-light normal-case leading-[1.05] tracking-[-0.03em]">
            {first}, here is today
          </span>
        </h1>
        <p className="mt-4 text-sm text-muted">
          {todayLabel()}
          <span className="block sm:inline">
            <span className="hidden sm:inline">. </span>
            {user.role}
            {user.department ? `, ${user.department}` : ""}
          </span>
        </p>
      </header>

      <Suspense fallback={<FiguresSkeleton count={perms.canSeeFees ? 4 : 3} />}>
        <Figures perms={perms} />
      </Suspense>

      <div className="grid grid-cols-[minmax(0,1fr)] border-b border-rule-strong lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0 lg:pr-8">
          {decides && (
            <div className="border-b border-rule">
              <Suspense fallback={<PanelSkeleton rows={4} />}>
                <WaitingOnMe userId={user.id} department={user.department} perms={perms} />
              </Suspense>
            </div>
          )}
          <Suspense fallback={<PanelSkeleton rows={5} />}>
            <ApprovalsQueue userId={user.id} department={user.department} perms={perms} />
          </Suspense>
        </div>
        <div className="min-w-0 border-t border-rule-strong lg:border-l lg:border-t-0 lg:pl-8">
          <Suspense fallback={<PanelSkeleton rows={4} />}>
            <StagePipeline canCreate={perms.canCreateProjects} />
          </Suspense>
          {perms.isSales && (
            <div className="border-t border-rule">
              <Suspense fallback={<PanelSkeleton rows={3} />}>
                <SalesTargets userId={user.id} />
              </Suspense>
            </div>
          )}
          <div className="border-t border-rule">
            <Suspense fallback={<PanelSkeleton rows={5} />}>
              <MyLeave userId={user.id} />
            </Suspense>
          </div>
        </div>
      </div>

      <div className="border-b border-rule-strong">
        <Suspense fallback={<PanelSkeleton rows={6} />}>
          <ActiveProjects canCreate={perms.canCreateProjects} />
        </Suspense>
      </div>

      {perms.isFounder && (
        <Suspense fallback={<PanelSkeleton rows={6} />}>
          <RecentOutflows />
        </Suspense>
      )}
    </div>
  );
}
