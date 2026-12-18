/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { apiErrorMessage } from "@/lib/apiError";

// Customer questions & answers about a product or a category.
export type QuestionStatus = "PENDING" | "APPROVED" | "HIDDEN";
/** ADMIN_FAQ = official FAQ written by the store team; CUSTOMER = a question a shopper asked. */
export type QuestionSource = "ADMIN_FAQ" | "CUSTOMER";
export interface PublicQuestion {
  id: string;
  question: string;
  answer: string;
  askerName: string;
  source: QuestionSource;
  answeredAt: string | null;
  createdAt: string;
}
export interface QuestionMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  unanswered?: number;
}
export interface Target {
  productId?: string;
  categoryId?: string;
}

const unwrap = (res: any) => res.data?.data ?? res.data;
const body = (res: any) => (Array.isArray(res.data?.data) ? res.data : (res.data?.data ?? res.data));

/**
 * Public: approved + answered questions, paginated (never all questions at once).
 * `source` narrows to the official FAQ or to customer questions; omitted = both (category / general pages).
 */
export const usePublicQuestions = (target: Target, page = 1, limit = 5, source?: QuestionSource) =>
  useQuery({
    queryKey: ["questions", "public", target.productId ?? target.categoryId ?? "global", source ?? "all", page, limit],
    queryFn: async () => {
      const b = body(await clientApi.get(endpoints.questions.public, { params: { ...target, ...(source ? { source } : {}), page, limit } }));
      return b as { data: PublicQuestion[]; meta: QuestionMeta };
    },
    staleTime: 60_000,
    placeholderData: keepPreviousData,
    retry: false,
  });

export const useAskQuestion = () =>
  useMutation({
    mutationFn: async (payload: Target & { question: string; name: string; email?: string; website?: string }) =>
      unwrap(await clientApi.post(endpoints.questions.public, payload)),
    onSuccess: () => toast.success("Thanks! Your question was sent. It will appear once our team answers it."),
    onError: (err: unknown) => toast.error(apiErrorMessage(err, "Could not send your question")),
  });

// ---- admin ------------------------------------------------------------------
export const useAdminQuestions = (params: {
  page?: number;
  limit?: number;
  target?: "product" | "category" | "global";
  productId?: string;
  categoryId?: string;
  status?: QuestionStatus;
  source?: QuestionSource;
  unanswered?: boolean;
  search?: string;
}) =>
  useQuery({
    queryKey: ["admin-questions", params],
    queryFn: async () => {
      const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ""));
      return body(await clientApi.get(endpoints.questions.list, { params: clean })) as { data: any[]; meta: QuestionMeta };
    },
    placeholderData: keepPreviousData,
    enabled: !!(params.productId || params.categoryId || params.target || params.page),
  });

const invalidate = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: ["admin-questions"] });
  qc.invalidateQueries({ queryKey: ["questions", "public"] });
};

export const useCreateQuestion = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: Target & { question: string; answer: string; status?: QuestionStatus }) =>
      unwrap(await clientApi.post(endpoints.questions.list, p)),
    onSuccess: () => {
      toast.success("FAQ added");
      invalidate(qc);
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, "Could not add the FAQ")),
  });
};

export const useUpdateQuestion = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string; question?: string; answer?: string; status?: QuestionStatus }) =>
      unwrap(await clientApi.patch(endpoints.questions.detail(id), payload)),
    onSuccess: () => {
      toast.success("Saved");
      invalidate(qc);
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, "Could not save the question")),
  });
};

export const useDeleteQuestion = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => unwrap(await clientApi.delete(endpoints.questions.detail(id))),
    onSuccess: () => {
      toast.success("Question deleted");
      invalidate(qc);
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, "Could not delete the question")),
  });
};
