import AdminPageHeader from "../../_components/common/AdminPageHeader";
import RestoreRehearsalComp from "../_components/RestoreRehearsal/RestoreRehearsalComp";
import { notFound } from "next/navigation";
import { RESTORE_REHEARSAL_UI_ENABLED } from "@/lib/featureFlags";

export default function RestoreRehearsalPage() {
  if (!RESTORE_REHEARSAL_UI_ENABLED) notFound();

  return (
    <div>
      <AdminPageHeader
        title="Database Restore Rehearsal"
        description="Select a completed full backup and restore it only into the harness-owned disposable scratch database. The server rechecks archive integrity before restore and records validation and cleanup evidence."
      />
      <RestoreRehearsalComp />
    </div>
  );
}
