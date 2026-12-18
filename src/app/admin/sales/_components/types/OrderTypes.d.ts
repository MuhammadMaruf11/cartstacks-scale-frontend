export type PaymentStatus = "unpaid" | "partial" | "full" | "refunded";

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "ready-to-ship"
  | "shipped"
  | "completed"
  | "cancelled"
  | "returned"
  | "refunded";

export interface OrderItem {
  id: number;
  date: string;
  invoiceNo: string;
  numberOfItems: number;
  customer: string;
  phoneNo: string;
  amount: number;
  deliveryCharge: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  remark: string;
  note: string;
}
