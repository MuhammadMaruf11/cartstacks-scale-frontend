export type PriceEditResult = { valid: true; regular: number; final: number; discount: number; discountType: "FLAT" | "NONE" } | { valid: false };

export function evaluatePriceEdit(regularRaw: unknown, finalRaw: unknown): PriceEditResult {
  const parse = (v: unknown) => typeof v === "string" && /^\d+$/.test(v.trim()) ? Number(v.trim()) : Number.NaN;
  const regular = parse(regularRaw);
  const final = parse(finalRaw);
  if (!Number.isSafeInteger(regular) || !Number.isSafeInteger(final) || regular < 0 || final < 0 || final > regular) return { valid: false };
  const discount = regular - final;
  return { valid: true, regular, final, discount, discountType: discount === 0 ? "NONE" : "FLAT" };
}

export function priceAfterRegularEdit(previousRegular: string, previousFinal: string, nextRegular: string): [string, string] {
  const oldRegular = /^\d+$/.test(previousRegular.trim()) ? Number(previousRegular.trim()) : Number.NaN;
  const oldFinal = /^\d+$/.test(previousFinal.trim()) ? Number(previousFinal.trim()) : Number.NaN;
  return [nextRegular, oldRegular === oldFinal ? nextRegular : previousFinal];
}
