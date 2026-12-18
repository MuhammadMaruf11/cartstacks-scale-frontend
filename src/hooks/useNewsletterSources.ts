/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

const body = (res: any) => (Array.isArray(res.data?.data) ? res.data : (res.data?.data ?? res.data));
const clean = (p: Record<string, any>) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== ""));

export type ManualConsent = "NONE" | "OPTED_IN" | "WITHDRAWN";
export interface ManualRecipient {
  id: string;
  email: string;
  normalizedEmail: string;
  name: string | null;
  notes: string | null;
  sourceLabel: string | null;
  consentStatus: ManualConsent;
  consentAt: string | null;
  consentNote: string | null;
  createdAt: string;
  suppressed: boolean;
  eligible: boolean;
  ineligibleReason: string | null;
}
export interface BulkResult {
  total: number;
  created: number;
  invalid: string[];
  duplicatesInInput: string[];
  alreadyExisting: string[];
}

export const useManualRecipients = (params: {
  page: number;
  limit: number;
  search?: string;
  consent?: ManualConsent;
  eligibility?: "eligible" | "ineligible" | "suppressed";
}) =>
  useQuery({
    queryKey: ["newsletter-manual", params],
    queryFn: async () => body(await clientApi.get(endpoints.newsletter.manualRecipients, { params: clean(params) })) as { data: ManualRecipient[]; meta: any },
    placeholderData: (prev) => prev,
  });

const err = (fallback: string) => (e: any) => {
  const m = e?.response?.data?.message;
  toast.error(Array.isArray(m) ? m.join(", ") : m || fallback);
};

export const useAddManualRecipient = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { email: string; name?: string; notes?: string; sourceLabel?: string }) =>
      body(await clientApi.post(endpoints.newsletter.manualRecipients, p)),
    onSuccess: () => { toast.success("Address added (no marketing consent yet)"); qc.invalidateQueries({ queryKey: ["newsletter-manual"] }); },
    onError: err("Could not add the address"),
  });
};

export type ManualImportRow = { email?: string; name?: string; notes?: string };
export type ManualImportPreview = {
  rows: { row: number; email: string; name: string | null; notes: string | null; errors: string[]; duplicateInFile: boolean; existing: boolean; suppressed: boolean }[];
  summary: { total: number; willImport: number; invalid: number; duplicatesInFile: number; alreadyExisting: number; suppressed: number };
  consentNote: string;
};
export type ManualImportResult = { total: number; imported: number; invalid: number; duplicatesInFile: number; alreadyExisting: number; skippedConcurrent: number; skipped: number };

// CSV import of manual e-mail recipients (rows are parsed in the browser, the server re-validates). Never consent.
export const useManualImportPreview = () =>
  useMutation({
    mutationFn: async (p: { rows: ManualImportRow[] }) =>
      body(await clientApi.post(endpoints.newsletter.manualRecipientsImportPreview, p)) as ManualImportPreview,
    onError: err("Could not check the file"),
  });

export const useManualImportCommit = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { rows: ManualImportRow[]; sourceLabel?: string }) =>
      body(await clientApi.post(endpoints.newsletter.manualRecipientsImportCommit, p)) as ManualImportResult,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["newsletter-manual"] }),
    onError: err("Could not import the file"),
  });
};

export const useUpdateManualRecipient = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...p }: { id: string; email?: string; name?: string; notes?: string; sourceLabel?: string }) =>
      body(await clientApi.patch(endpoints.newsletter.manualRecipient(id), p)),
    onSuccess: () => { toast.success("Saved"); qc.invalidateQueries({ queryKey: ["newsletter-manual"] }); },
    onError: err("Could not save"),
  });
};

export const useDeleteManualRecipient = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => body(await clientApi.delete(endpoints.newsletter.manualRecipient(id))),
    onSuccess: () => { toast.success("Removed"); qc.invalidateQueries({ queryKey: ["newsletter-manual"] }); },
    onError: err("Could not remove"),
  });
};

export const useRecordManualConsent = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, note, reconsent }: { id: string; note: string; reconsent?: boolean }) =>
      body(await clientApi.post(endpoints.newsletter.manualRecipientConsent(id), { note, reconsent })),
    onSuccess: () => { toast.success("Consent recorded"); qc.invalidateQueries({ queryKey: ["newsletter-manual"] }); },
    onError: err("Could not record consent"),
  });
};

export const useWithdrawManualConsent = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => body(await clientApi.post(endpoints.newsletter.manualRecipientWithdraw(id))),
    onSuccess: () => { toast.success("Consent withdrawn"); qc.invalidateQueries({ queryKey: ["newsletter-manual"] }); },
    onError: err("Could not withdraw consent"),
  });
};

export const useManualRecipientHistory = (id: string | null) =>
  useQuery({
    queryKey: ["newsletter-manual-history", id],
    queryFn: async () => body(await clientApi.get(endpoints.newsletter.manualRecipientHistory(id as string))) as { data: any[] },
    enabled: !!id,
  });

export const useNewsletterCustomers = (params: { page: number; limit: number; search?: string }) =>
  useQuery({
    queryKey: ["newsletter-customers", params],
    queryFn: async () => body(await clientApi.get(endpoints.newsletter.customers, { params: clean(params) })) as { data: any[]; meta: any },
    placeholderData: (prev) => prev,
  });

export const useRecipientHistory = (campaignId: string, recipientId: string | null) =>
  useQuery({
    queryKey: ["newsletter-recipient-history", campaignId, recipientId],
    queryFn: async () =>
      body(await clientApi.get(endpoints.newsletter.campaignHistory(campaignId), { params: { recipientId, limit: 200 } })) as { data: any[] },
    enabled: !!recipientId,
  });

export type UnknownDecision = "CONFIRMED_SENT" | "CONFIRMED_NOT_SENT" | "RETRY_AT_OWN_RISK";

/** One recipient whose provider outcome is unknown. Needs newsletter.view_audit AND newsletter.send (the backend enforces both). */
export const useResolveUnknownOutcome = (campaignId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: {
      recipientId: string;
      decision: UnknownDecision;
      reason: string;
      expectedEventId: string;
      confirmDuplicateRisk?: boolean;
      providerMessageId?: string;
    }) => {
      const { recipientId, ...payload } = v;
      return body(await clientApi.post(endpoints.newsletter.resolveUnknown(campaignId, recipientId), payload)) as {
        ok: true; decision: UnknownDecision; status: string; eventId: string;
      };
    },
    onSuccess: (r, v) => {
      toast.success(
        r.decision === "CONFIRMED_SENT" ? "Marked as sent" : r.decision === "CONFIRMED_NOT_SENT" ? "Marked as not sent" : "Queued again (possible duplicate)",
      );
      qc.invalidateQueries({ queryKey: ["newsletter-campaigns"] });
      qc.invalidateQueries({ queryKey: ["newsletter-recipient-history", campaignId, v.recipientId] });
    },
    onError: (e: any, v) => {
      toast.error(e?.response?.data?.message || "Could not record the decision");
      // a 409 means the recipient changed meanwhile: reload its history so the admin reviews the current state
      if (e?.response?.status === 409) {
        qc.invalidateQueries({ queryKey: ["newsletter-recipient-history", campaignId, v.recipientId] });
        qc.invalidateQueries({ queryKey: ["newsletter-campaigns"] });
      }
    },
  });
};
