import AdminPageHeader from "../../_components/common/AdminPageHeader";
import DbBackupComp from "../_components/DbBackup/DbBackupComp";

export default function DatabaseBackupPage() {
  return (
    <div>
      <AdminPageHeader
        title="Full Database Backup"
        description="Create a full PostgreSQL backup on the server and download it. Backup only: nothing is restored, reset or deleted."
      />
      <DbBackupComp />
    </div>
  );
}
