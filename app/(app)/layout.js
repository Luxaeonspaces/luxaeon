import Sidebar from "@/app/components/Sidebar";
import BackButton from "@/app/components/BackButton";
import QuickLinks from "@/app/components/QuickLinks";
import { quickLinksFor } from "@/lib/navigation";
import { requireUser } from "@/lib/session";


export default async function AppLayout({ children }) {
  const { user, perms } = await requireUser();

  return (
    <div className="flex h-dvh overflow-hidden bg-paper">
      <Sidebar
        fullName={user.fullName}
        role={user.role}
        department={user.department}
        perms={{
          canSeeFinance: perms.canSeeFinance,
          canManageUsers: perms.canManageUsers,
          canManageHr: perms.canManageHr,
          canSeeAudit: perms.canSeeAudit,
          canProcessProcurement: perms.canProcessProcurement,
          canManageSalesTargets: perms.canManageSalesTargets,
          canManageAppraisals: perms.canManageAppraisals,
          canHodApproveAppraisal: perms.canHodApproveAppraisal,
          canManageOnboarding: perms.canManageOnboarding,
          canSeeAllActivity: perms.canSeeAllActivity,
          canSeeReports: perms.canSeeReports,
          canManagePayroll: perms.canManagePayroll,
        }}
      />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="sticky top-0 z-[200] flex h-14 shrink-0 items-center gap-3 border-b border-rule-strong bg-paper/90 pl-16 pr-4 backdrop-blur-md sm:pr-6 lg:px-8">
          <BackButton />
          <QuickLinks links={quickLinksFor(perms)} action={{ href: "/outflow", label: "Raise outflow" }} />
        </header>
        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[var(--container)] px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
