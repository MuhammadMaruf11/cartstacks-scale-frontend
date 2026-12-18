import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

// Typed mirror of the backend accounting API (src/modules/accounting). Every
// figure is computed on the server; nothing here re-derives money.

export interface Period {
  from?: string; // YYYY-MM-DD, inclusive, Asia/Dhaka
  to?: string;
}
export interface Paged {
  page?: number;
  limit?: number;
}
export interface PageMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SalesBucket {
  orders: number;
  grossProductAmount: number;
  discounts: number;
  couponDiscounts: number;
  otherDiscounts: number;
  deliveryCharges: number;
  /** historical Platform Fee only (same meaning as before the COD fee existed) */
  platformFees: number;
  /** COD fee (1% of product price) on storefront orders; reported apart from platformFees */
  codFees: number;
  orderValue: number;
  netSales: number;
}
export interface SalesReport {
  period: { from: string; to: string; timezone: string };
  completed: SalesBucket;
  booked: SalesBucket;
  excluded: SalesBucket;
  excludedByStatus: Record<string, SalesBucket>;
  ordersByStatus: Record<string, number>;
}
export interface AccountingSummary {
  period: { from: string; to: string; timezone: string };
  sales: { completed: SalesBucket; booked: SalesBucket; excluded: SalesBucket };
  collections: { received: number; refunded: number; netCollected: number; platformFeeRefunded: number; codFeeRefunded: number };
  outstanding: { orders: number; amount: number; codOrders: number; codAmount: number };
  expenses: { amount: number };
  platformFees: { onCompletedOrders: number; onBookedOrders: number; refunded: number };
  codFees: { onCompletedOrders: number; onBookedOrders: number; refunded: number };
  netCashMovement: number;
}
export interface CollectionRow {
  orderId: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  createdAt: string;
  productSubtotal: number;
  discount: number;
  delivery: number;
  platformFee: number;
  codFee: number;
  feeKind: "COD" | "PLATFORM";
  total: number;
  received: number;
  refunded: number;
  net: number;
  outstanding: number;
  isCod: boolean;
  methods: string | null;
}
export interface TransactionRow {
  id: string;
  at: string;
  orderId: string;
  orderNumber: string;
  type: "RECEIPT" | "REFUND";
  method: string;
  amount: number;
  countedAmount: number;
  platformFeeAmount: number | null;
  codFeeAmount: number | null;
  status: string;
  reference: string | null;
  reason: string | null;
  source: string | null;
  recordedBy: string | null;
}
export interface CashBank {
  period: { from: string; to: string; timezone: string };
  methods: { method: string; inflow: number; refunds: number; expenses: number; net: number }[];
  totals: { inflow: number; refunds: number; expenses: number; net: number };
  balances: null;
  note: string;
}
export interface Expense {
  id: string;
  amount: number | string;
  expenseDate: string;
  category: string;
  method: string;
  description: string;
  reference: string | null;
  status: "ACTIVE" | "VOIDED";
  version: number;
  voidReason: string | null;
  createdBy: { id: string; name: string } | null;
  voidedBy: { id: string; name: string } | null;
}
export interface ExpenseList {
  data: Expense[];
  meta: PageMeta;
  period: { from: string; to: string };
  totals: { activeAmount: number; byCategory: { category: string; amount: number; count: number }[] };
}
export interface AccountingMeta {
  expenseCategories: string[];
  expenseMethods: string[];
  timezone: string;
}
export interface ExpenseInput {
  amount: number;
  expenseDate: string;
  category: string;
  method: string;
  description: string;
  reference?: string;
  idempotencyKey?: string;
}
export interface RefundInput {
  orderId: string;
  gateway: string;
  amount: number;
  reason: string;
  idempotencyKey: string;
  platformFeeAmount?: number;
}

// The API wraps payloads in { data } on some routes (global interceptor); unwrap once.
const unwrap = <T>(body: unknown): T => {
  const b = body as { data?: unknown; success?: boolean };
  return (b && typeof b === "object" && "success" in b && b.data !== undefined ? b.data : body) as T;
};

export const accountingService = {
  meta: async () => unwrap<AccountingMeta>((await clientApi.get(endpoints.accounting.meta)).data),
  summary: async (p: Period) => unwrap<AccountingSummary>((await clientApi.get(endpoints.accounting.summary, { params: p })).data),
  sales: async (p: Period) => unwrap<SalesReport>((await clientApi.get(endpoints.accounting.sales, { params: p })).data),
  collections: async (p: Period & Paged & { view?: string }) =>
    unwrap<{ data: CollectionRow[]; meta: PageMeta }>((await clientApi.get(endpoints.accounting.collections, { params: p })).data),
  transactions: async (p: Period & Paged & { type?: string; method?: string }) =>
    unwrap<{ data: TransactionRow[]; meta: PageMeta }>((await clientApi.get(endpoints.accounting.transactions, { params: p })).data),
  cashBank: async (p: Period) => unwrap<CashBank>((await clientApi.get(endpoints.accounting.cashBank, { params: p })).data),
  expenses: async (p: Period & Paged & { category?: string; method?: string; status?: string }) =>
    unwrap<ExpenseList>((await clientApi.get(endpoints.accounting.expenses, { params: p })).data),
  createExpense: async (body: ExpenseInput) => (await clientApi.post(endpoints.accounting.expenses, body)).data,
  updateExpense: async ({ id, ...body }: { id: string; expectedVersion: number; reason: string } & Partial<ExpenseInput>) =>
    (await clientApi.patch(endpoints.accounting.expense(id), body)).data,
  voidExpense: async ({ id, reason }: { id: string; reason: string }) =>
    (await clientApi.post(endpoints.accounting.voidExpense(id), { reason })).data,
  recordRefund: async (b: RefundInput) =>
    (await clientApi.post(endpoints.payments.create, { ...b, status: "REFUNDED" })).data,

  /** CSV with the SAME filters as the visible list; saved through a temporary link. */
  downloadCsv: async (dataset: "transactions" | "expenses" | "orders", params: Record<string, string | undefined>) => {
    const res = await clientApi.get(endpoints.accounting.export(dataset), { params, responseType: "blob" });
    const cd = String(res.headers["content-disposition"] ?? "");
    const name = /filename="?([^";]+)"?/.exec(cd)?.[1] ?? `${dataset}.csv`;
    const url = URL.createObjectURL(res.data as Blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
