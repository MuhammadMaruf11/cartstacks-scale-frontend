import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

// Server-priced totals for the current cart + zone (+ coupon). Produced by the
// same backend pipeline that prices the final order — see POST /v1/orders/quote.
export interface CheckoutQuote {
  subtotal: number;
  discountAmount: number;
  deliveryCharge: number;
  // MINI PHASE 11: Platform Fee is no longer charged at checkout (the server sends 0). The COD fee (1% of the product price,
  // priced by the server and already inside `total`) is `codFee`.
  platformFee: number;
  codFee: number;
  codDeliveryCategory: "INSIDE_DHAKA" | "OUTSIDE_DHAKA";
  total: number;
  deliveryZoneName: string | null;
}

export const checkoutService = {
  getDeliveryZones: async () => {
    const { data } = await clientApi.get(endpoints.deliveryCharge.list, {
      params: { isActive: true, limit: 50 },
    });
    return data;
  },
  getPaymentMethods: async () => {
    const { data } = await clientApi.get(
      endpoints.settings.getPublicByKey("payment_methods_public"),
    );
    return data;
  },
  // Only identifiers and quantities are sent; the server derives weight,
  // subtotal and quantity itself, so the preview can never disagree with the
  // order it previews.
  quote: async (payload: {
    items: { productId: string; productVariationId?: string; quantity: number }[];
    deliveryZoneId: string;
    address: { divisionId: string; districtId: string; thanaId: string };
    couponCode?: string;
  }): Promise<CheckoutQuote> => {
    const { data } = await clientApi.post(endpoints.orders.quote, payload);
    return data?.data ?? data;
  },
  validateCoupon: async (payload: { code: string; subtotal: number }) => {
    const { data } = await clientApi.post(endpoints.coupons.validate, payload);
    return data;
  },
};
