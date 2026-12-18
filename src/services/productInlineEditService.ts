/* eslint-disable @typescript-eslint/no-explicit-any */
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

// Mini Phase 10 - the two narrow JSON endpoints behind the Product List inline editors. The server returns the authoritative
// list-shaped product row ({ changed, replayed, variationId, product }).
export interface InlineSaveResult {
  changed: boolean;
  replayed: boolean;
  variationId: string;
  product: any;
}

export async function saveVariationPrice(
  productId: string,
  variationId: string,
  body: { price: number; expectedPrice: number; finalPrice?: number; expectedFinalPrice?: number },
): Promise<InlineSaveResult> {
  const res = await clientApi.patch(endpoints.products.updateVariationPrice(productId, variationId), body);
  return res.data?.data ?? res.data;
}

export async function saveVariationStock(
  productId: string,
  variationId: string,
  body: { quantity: number; expectedQuantity: number; requestId: string },
): Promise<InlineSaveResult> {
  const res = await clientApi.patch(endpoints.products.updateVariationStock(productId, variationId), body);
  return res.data?.data ?? res.data;
}
