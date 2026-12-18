/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import toast from "react-hot-toast";

export interface ContentPreview {
  channel: "EMAIL" | "WHATSAPP" | "SMS";
  html: string | null;
  text: string;
  blank: boolean;
}

export const previewNewsletterContent = async (
  channel: ContentPreview["channel"],
  body: string,
): Promise<ContentPreview> => {
  const { data } = await clientApi.post(endpoints.newsletter.preview, {
    channel,
    body,
  });
  return (data?.data ?? data) as ContentPreview;
};

// server-side pagination / filtering / sorting of a campaign's recipients
export interface RecipientParams {
  page?: number;
  limit?: number;
  status?: string; // display status: PENDING | SENDING | ACCEPTED | FAILED | RETRY | UNKNOWN | EXCLUDED
  source?: string; // SUBSCRIBER | MANUAL | CUSTOMER | PURCHASER
  search?: string;
  sort?: "target" | "status" | "attempts" | "updatedAt" | "sourceType";
  dir?: "asc" | "desc";
}

const newsletterService = {
  create: async (payload: any) => {
    const { data } = await clientApi.post(
      endpoints.newsletter.campaigns,
      payload,
    );
    return data;
  },
  getAll: async (params?: { page?: number; limit?: number }) => {
    const { data } = await clientApi.get(endpoints.newsletter.campaigns, {
      params,
    });
    return data;
  },
  getById: async (id: string) => {
    const { data } = await clientApi.get(
      endpoints.newsletter.campaignDetail(id),
    );
    return data;
  },
  getRecipients: async (
    id: string,
    params?: RecipientParams,
  ) => {
    const { data } = await clientApi.get(
      endpoints.newsletter.campaignRecipients(id),
      { params },
    );
    return data;
  },
};

export const useNewsletterCampaigns = (params?: {
  page?: number;
  limit?: number;
}) =>
  useQuery({
    queryKey: ["newsletter-campaigns", params],
    queryFn: () => newsletterService.getAll(params),
  });

export const useNewsletterCampaignDetail = (
  id: string,
  options?: { refetchInterval?: number },
) =>
  useQuery({
    queryKey: ["newsletter-campaigns", id],
    queryFn: () => newsletterService.getById(id),
    enabled: !!id,
    // Polls while a campaign is actively sending so the admin sees
    // sent/failed/pending counts update without manually refreshing —
    // capped by the caller once the campaign is no longer PROCESSING.
    refetchInterval: options?.refetchInterval,
  });

export const useNewsletterRecipients = (
  id: string,
  params?: RecipientParams,
  options?: { refetchInterval?: number },
) =>
  useQuery({
    queryKey: ["newsletter-campaigns", id, "recipients", params],
    queryFn: () => newsletterService.getRecipients(id, params),
    enabled: !!id,
    refetchInterval: options?.refetchInterval,
  });

export const useCreateNewsletterCampaign = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: newsletterService.create,
    onSuccess: () => {
      toast.success(
        "Campaign created. Messages are being sent in the background.",
      );
      qc.invalidateQueries({ queryKey: ["newsletter-campaigns"] });
      qc.invalidateQueries({ queryKey: ["newsletter-contacts"] });
    },
    onError: (e: any) => {
      // the compose form asks the admin to confirm a near-duplicate send itself; no toast for that
      if (e?.response?.data?.code === "DUPLICATE_RECENT_CAMPAIGN") return;
      toast.error(e?.response?.data?.message || "Failed to create campaign");
    },
  });
};

export type Channel = "EMAIL" | "WHATSAPP" | "SMS";
export type ContactStatus = "NONE" | "PENDING" | "SENT" | "FAILED";
// Marketing consent. NONE = never consented (not emailed), OPTED_IN = explicit consent recorded, WITHDRAWN = opted out.
export type ConsentStatus = "NONE" | "OPTED_IN" | "WITHDRAWN";
export interface AudienceExcluded {
  noConsent: number;
  withdrawn: number;
  suppressed: number;
}
export interface AudiencePreview {
  eligible: number;
  skippedInvalid: number;
  excluded: AudienceExcluded;
  overLimit: boolean;
  limit: number;
}
const body = (res: any) =>
  Array.isArray(res.data?.data) ? res.data : (res.data?.data ?? res.data);

export const useNewsletterProviders = () =>
  useQuery({
    queryKey: ["newsletter-providers"],
    queryFn: async () =>
      body(await clientApi.get(endpoints.newsletter.providers)) as Record<
        Channel,
        boolean
      >,
    staleTime: 5 * 60_000,
  });

export type ProviderState = "CONFIGURED" | "NOT_CONFIGURED" | "INVALID";
export interface ProviderStatus {
  channel: Channel;
  state: ProviderState;
  missing: string[]; // variable NAMES only
  problems: string[];
  warnings: string[];
  message: string;
}
export interface ProviderTest {
  channel: Channel;
  state: "CONNECTED" | "CONNECTION_FAILED" | "NOT_CONFIGURED" | "INVALID" | "UNTESTABLE";
  code?: string;
  message: string;
}

// Per-channel diagnostics. Short staleTime + refetch on focus: after the owner fixes the server environment and
// restarts, the page must not keep showing a stale "not configured" for minutes.
// enabled=false for admins without newsletter.manage_providers (the server would answer 403); the composer then relies on
// the server-side provider check at send time.
export const useNewsletterProviderStatus = (enabled = true) =>
  useQuery({
    enabled,
    queryKey: ["newsletter-provider-status"],
    queryFn: async () =>
      body(await clientApi.get(`${endpoints.newsletter.providers}/status`)) as Record<Channel, ProviderStatus>,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  });

export const useTestNewsletterProvider = () =>
  useMutation({
    mutationFn: async (channel: Channel) =>
      body(await clientApi.post(`${endpoints.newsletter.providers}/${channel}/test`)) as ProviderTest,
  });

export const useNewsletterContacts = (params: {
  page: number;
  limit: number;
  search?: string;
  statusChannel?: Channel;
  status?: ContactStatus;
  consent?: ConsentStatus;
}) =>
  useQuery({
    queryKey: ["newsletter-contacts", params],
    queryFn: async () => {
      const clean = Object.fromEntries(
        Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
      );
      return body(
        await clientApi.get(endpoints.newsletter.contacts, { params: clean }),
      ) as { data: any[]; meta: any };
    },
    placeholderData: (prev) => prev,
  });

export const useNewsletterPurchasers = (params: {
  sku: string;
  page: number;
  limit: number;
  channel?: Channel;
  // only customers who ordered from this shop (omit = all shops)
  storeId?: string;
}) =>
  useQuery({
    queryKey: ["newsletter-purchasers", params],
    queryFn: async () =>
      body(
        await clientApi.get(endpoints.newsletter.purchasers, { params }),
      ) as { data: any[]; meta: any },
    enabled: params.sku.trim().length > 0,
    placeholderData: (prev) => prev,
  });

export const useSaveNewsletterContact = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: {
      id?: string;
      name?: string;
      email?: string;
      extraEmails?: string[];
      phone?: string;
      // CREATE only. Consent is never changed by editing a contact (use the consent actions).
      marketingConsent?: boolean;
      consentNote?: string;
    }) =>
      id
        ? (
            await clientApi.patch(
              endpoints.newsletter.contactDetail(id),
              payload,
            )
          ).data
        : (await clientApi.post(endpoints.newsletter.contacts, payload)).data,
    onSuccess: () => {
      toast.success("Contact saved");
      qc.invalidateQueries({ queryKey: ["newsletter-contacts"] });
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message || "Could not save the contact"),
  });
};

export const useDeleteNewsletterContact = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      (await clientApi.delete(endpoints.newsletter.contactDetail(id))).data,
    onSuccess: () => {
      toast.success("Contact deleted");
      qc.invalidateQueries({ queryKey: ["newsletter-contacts"] });
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message || "Could not delete the contact"),
  });
};

export interface ImportConsent {
  confirmed: boolean;
  note?: string;
}
export interface ImportInput {
  rows: { name?: string; email?: string; phone?: string }[];
  consent: ImportConsent;
}

export const useImportPreview = () =>
  useMutation({
    mutationFn: async ({ rows, consent }: ImportInput) =>
      body(
        await clientApi.post(endpoints.newsletter.importPreview, { rows, consent }),
      ) as { rows: any[]; summary: any; consentMode: "NONE" | "CONFIRMED" },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message || "Could not check the file"),
  });

export const useImportCommit = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ rows, consent }: ImportInput) =>
      body(
        await clientApi.post(endpoints.newsletter.importCommit, { rows, consent }),
      ) as {
        created: number;
        updated: number;
        invalid: number;
        duplicates: number;
        total: number;
        optedIn: number;
        suppressedBlocked: number;
        consentMode: "NONE" | "CONFIRMED";
      },
    onSuccess: (r) => {
      toast.success(
        `Import finished: ${r.created} added, ${r.updated} updated, ${r.invalid + r.duplicates} skipped`,
      );
      qc.invalidateQueries({ queryKey: ["newsletter-contacts"] });
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message || "Import failed"),
  });
};

// ---- compliance: consent, suppression, audience preview, pause/resume ----

export interface ComplianceStatus {
  unsubscribeReady: boolean;
  problem: string | null;
  oneClickUnsubscribe: boolean;
  consentTextVersion: string;
  footerAddressConfigured: boolean;
  whatsappSmsOptOut: "manual";
  // contacts from the old public form with no recorded consent, waiting for the owner's decision
  legacyUnconfirmed: number;
}

// Short staleTime: after the owner sets NEWSLETTER_UNSUBSCRIBE_SECRET and restarts, the warning must clear promptly.
export const useNewsletterCompliance = () =>
  useQuery({
    queryKey: ["newsletter-compliance"],
    queryFn: async () =>
      body(await clientApi.get(endpoints.newsletter.compliance)) as ComplianceStatus,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  });

// Dry run: exactly how many will be sent to and why others are excluded. Debounce in the caller.
export const useAudiencePreview = (
  payload: { channel: Channel; emailMode?: "primary" | "all"; audience: any } | null,
) =>
  useQuery({
    queryKey: ["newsletter-audience-preview", payload],
    queryFn: async () =>
      body(
        await clientApi.post(endpoints.newsletter.audiencePreview, payload),
      ) as AudiencePreview,
    enabled: !!payload,
    placeholderData: (prev) => prev,
    staleTime: 10_000,
  });

export const useRecordConsent = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      note,
      reconsent,
    }: {
      id: string;
      note: string;
      reconsent?: boolean;
    }) =>
      (
        await clientApi.post(endpoints.newsletter.contactConsent(id), {
          note,
          ...(reconsent ? { reconsent: true } : {}),
        })
      ).data,
    onSuccess: () => {
      toast.success("Consent recorded");
      qc.invalidateQueries({ queryKey: ["newsletter-contacts"] });
      qc.invalidateQueries({ queryKey: ["newsletter-suppressions"] });
      qc.invalidateQueries({ queryKey: ["newsletter-audience-preview"] });
    },
    // RECONSENT_REQUIRED is handled by the dialog (it asks for explicit confirmation), so no toast for it
    onError: (e: any) => {
      if (e?.response?.data?.code === "RECONSENT_REQUIRED") return;
      toast.error(e?.response?.data?.message || "Could not record consent");
    },
  });
};

// The owner's single, explicit, audited decision about legacy public sign-ups (nothing is opted in automatically).
export const useConfirmLegacySignups = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (note: string) =>
      body(await clientApi.post(endpoints.newsletter.legacyConfirm, { note })) as {
        confirmed: number;
        skippedSuppressed: number;
      },
    onSuccess: (r) => {
      toast.success(`${r.confirmed} legacy sign-up${r.confirmed === 1 ? "" : "s"} confirmed${r.skippedSuppressed ? `; ${r.skippedSuppressed} left unsubscribed` : ""}`);
      qc.invalidateQueries({ queryKey: ["newsletter-contacts"] });
      qc.invalidateQueries({ queryKey: ["newsletter-compliance"] });
      qc.invalidateQueries({ queryKey: ["newsletter-audience-preview"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Could not confirm the legacy sign-ups"),
  });
};

export const useWithdrawConsent = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, note }: { id: string; note?: string }) =>
      (
        await clientApi.post(endpoints.newsletter.contactWithdraw(id), note ? { note } : {})
      ).data,
    onSuccess: () => {
      toast.success("Contact opted out of marketing messages");
      qc.invalidateQueries({ queryKey: ["newsletter-contacts"] });
      qc.invalidateQueries({ queryKey: ["newsletter-suppressions"] });
      qc.invalidateQueries({ queryKey: ["newsletter-audience-preview"] });
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message || "Could not update the contact"),
  });
};

export const useNewsletterSuppressions = (params: {
  page: number;
  limit: number;
  search?: string;
  channel?: Channel;
}) =>
  useQuery({
    queryKey: ["newsletter-suppressions", params],
    queryFn: async () => {
      const clean = Object.fromEntries(
        Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
      );
      return body(
        await clientApi.get(endpoints.newsletter.suppressions, { params: clean }),
      ) as { data: any[]; meta: any };
    },
    placeholderData: (prev) => prev,
  });

const campaignAction = (
  url: (id: string) => string,
  okMessage: string,
  failMessage: string,
) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => body(await clientApi.post(url(id))) as { status: string },
    onSuccess: () => {
      toast.success(okMessage);
      qc.invalidateQueries({ queryKey: ["newsletter-campaigns"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || failMessage),
  });
};
export const usePauseCampaign = () =>
  campaignAction(endpoints.newsletter.campaignPause, "Campaign paused", "Could not pause the campaign");
export const useResumeCampaign = () =>
  campaignAction(endpoints.newsletter.campaignResume, "Campaign resumed", "Could not resume the campaign");

export const useRetryFailedRecipients = () => {
  const qc = useQueryClient();
  return useMutation({
    // Bulk retry NEVER includes unknown-outcome recipients (they may already have the message). Those are resolved
    // one by one with useResolveUnknownOutcome (evidence + explicit duplicate-risk confirmation).
    mutationFn: async ({ id }: { id: string }) =>
      body(await clientApi.post(endpoints.newsletter.retryFailed(id))) as { requeued: number },
    onSuccess: (r) => {
      toast.success(
        r.requeued
          ? `${r.requeued} failed message(s) queued again`
          : "No failed messages to retry",
      );
      qc.invalidateQueries({ queryKey: ["newsletter-campaigns"] });
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message || "Could not retry"),
  });
};
