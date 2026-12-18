/* eslint-disable @typescript-eslint/no-explicit-any */
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { saveBlob, blobErrorBody } from "@/lib/saveBlob";
import { apiErrorMessage } from "@/lib/apiError";
import { isValidBackupId } from "@/lib/dbBackup";
import type { VerificationLatest, VerificationRun } from "@/lib/archiveVerification";
import type { BackupHealth, BackupJob, BackupList } from "@/lib/dbBackup";

// PHASE 09B: thin client for /db-backup. Every route needs system.db_backup. Nothing here can restore or delete a backup.
const unwrap = <T,>(d: any): T => (d?.data ?? d) as T;
const E = endpoints.dbBackup;

export const dbBackupService = {
  health: async () => unwrap<BackupHealth>((await clientApi.get(E.health)).data),
  list: async (params: { page: number; limit: number }) => unwrap<BackupList>((await clientApi.get(E.jobs, { params })).data),
  /** `confirm: true` is the explicit confirmation of the dialog. The server answers 202 with the QUEUED job. */
  start: async () => unwrap<BackupJob>((await clientApi.post(E.jobs, { confirm: true })).data),
  // PHASE 09CC: verification (09CB API). Read-only; never contacts a database; needs system.db_backup.
  startVerification: async (id: string) => unwrap<VerificationRun>((await clientApi.post(E.verify(id), {})).data),
  latestVerification: async (id: string) => unwrap<VerificationLatest>((await clientApi.get(E.verifyLatest(id))).data),
  verificationRun: async (runId: string) => unwrap<VerificationRun>((await clientApi.get(E.verifyRun(runId))).data),
  /** Saves the dump to the PC. Errors arrive as a Blob; decode them for a real message. */
  download: async (id: string): Promise<{ ok: true } | { ok: false; message: string }> => {
    if (!isValidBackupId(id)) return { ok: false, message: "Invalid backup id." };
    try {
      const res = await clientApi.get(E.download(id), { responseType: "blob", timeout: 0 });
      saveBlob(res.data as Blob, `${id}.dump`);
      return { ok: true };
    } catch (err) {
      const body = await blobErrorBody(err);
      return { ok: false, message: apiErrorMessage(body !== undefined ? { response: { data: body } } : err, "Could not download the backup") };
    }
  },
};
