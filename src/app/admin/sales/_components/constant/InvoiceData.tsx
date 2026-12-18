export interface InvoiceItem {
  id: number;
  sl: number;
  itemDescription: string;
  price: number;
  quantity: string;
  total: number;
}

export interface InvoiceData {
  id: string;
  invoiceNo: string;
  date: string;
  address: string;
  mobile: string;
  email: string;
  soldBy: string;
  remark: string;
  billing: {
    name: string;
    mobile: string;
    address: string;
  };
  shipping: {
    name: string;
    mobile: string;
    address: string;
  };
  items: InvoiceItem[];
  subtotal: number;
  deliveryCharge: number;
  platformFee?: number;
  total: number;
  paid: number;
  due: number;
  dueRemaining: number;
  inWords: string;
}
