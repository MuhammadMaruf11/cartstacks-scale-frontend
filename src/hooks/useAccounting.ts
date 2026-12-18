import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { apiErrorMessage } from "@/lib/apiError";
import { accountingService, type ExpenseInput, type Paged, type Period } from "@/services/accountingService";

// One query per screen; lists keep the previous page on screen while the next
// loads (no flicker, no duplicate requests). Report data is never refetched on
// window focus — it only changes when an admin records something, and every
// mutation below invalidates the whole ["accounting"] tree.
const REPORT = { staleTime: 30_000, refetchOnWindowFocus: false } as const;

export const useAccountingMeta = () =>
  useQuery({ queryKey: ["accounting", "meta"], queryFn: accountingService.meta, staleTime: Infinity });

export const useAccountingSummary = (p: Period) =>
  useQuery({ queryKey: ["accounting", "summary", p], queryFn: () => accountingService.summary(p), ...REPORT });

export const useAccountingSales = (p: Period) =>
  useQuery({ queryKey: ["accounting", "sales", p], queryFn: () => accountingService.sales(p), ...REPORT });

export const useCollections = (p: Period & Paged & { view?: string }) =>
  useQuery({
    queryKey: ["accounting", "collections", p],
    queryFn: () => accountingService.collections(p),
    placeholderData: keepPreviousData,
    ...REPORT,
  });

export const useTransactions = (p: Period & Paged & { type?: string; method?: string }) =>
  useQuery({
    queryKey: ["accounting", "transactions", p],
    queryFn: () => accountingService.transactions(p),
    placeholderData: keepPreviousData,
    ...REPORT,
  });

export const useCashBank = (p: Period) =>
  useQuery({ queryKey: ["accounting", "cash-bank", p], queryFn: () => accountingService.cashBank(p), ...REPORT });

export const useExpenses = (p: Period & Paged & { category?: string; method?: string; status?: string }) =>
  useQuery({
    queryKey: ["accounting", "expenses", p],
    queryFn: () => accountingService.expenses(p),
    placeholderData: keepPreviousData,
    ...REPORT,
  });

function useAccountingMutation<TVars, TRes>(fn: (v: TVars) => Promise<TRes>, success: string, alsoInvalidate: string[] = []) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      toast.success(success);
      qc.invalidateQueries({ queryKey: ["accounting"] });
      for (const k of alsoInvalidate) qc.invalidateQueries({ queryKey: [k] });
    },
    onError: (e: unknown) => toast.error(apiErrorMessage(e, "Something went wrong. Please try again.")),
  });
}

export const useCreateExpense = () => useAccountingMutation((b: ExpenseInput) => accountingService.createExpense(b), "Expense recorded");
export const useUpdateExpense = () => useAccountingMutation(accountingService.updateExpense, "Expense updated");
export const useVoidExpense = () => useAccountingMutation(accountingService.voidExpense, "Expense voided");
export const useRecordRefund = () => useAccountingMutation(accountingService.recordRefund, "Refund recorded", ["orders", "payments"]);
