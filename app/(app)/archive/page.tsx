import { Suspense } from "react";
import { requireUser } from "@/lib/session";

import ArchiveHeader from "./components/ArchiveHeader";
import ArchiveNav from "./components/ArchiveNav";
import ArchiveTable from "./components/ArchiveTable";
import ArchiveTableSkeleton from "./components/ArchiveTableSkeleton";

export default async function ArchivePage() {
  const { perms } = await requireUser();
  return (
    <div className="space-y-6">
      <ArchiveHeader />

      <ArchiveNav />

      <Suspense fallback={<ArchiveTableSkeleton />}>
        <ArchiveTable canSeeFees={perms.canSeeFees} />
      </Suspense>
    </div>
  );
}