"use client";

// Mini Phase 07 - antd InputNumber for a Product / Variation price: whole numbers only.
// It does NOT round: keys that cannot be part of a whole price (. , e - +) and non-digit pastes are simply not entered, step is 1, and a
// value that still arrives as a decimal (e.g. loaded from a legacy record) stays visible and is REJECTED by the form validation.
import { InputNumber, type InputNumberProps } from "antd";
import { isBlockedPriceKey, isPasteableWholePrice } from "@/lib/wholePrice";

export default function WholePriceInput({
  onKeyDown,
  onPaste,
  allowNegative = false,
  min,
  ...rest
}: InputNumberProps<number> & { /** only for a 'change by' amount, never for a price itself */ allowNegative?: boolean }) {
  return (
    <InputNumber<number>
      step={1}
      min={allowNegative ? min : (min ?? 0)}
      inputMode="numeric"
      {...rest}
      onKeyDown={(e) => {
        if (isBlockedPriceKey(e.key) && !(allowNegative && (e.key === "-" || e.key === "+")) && !e.ctrlKey && !e.metaKey) e.preventDefault();
        onKeyDown?.(e);
      }}
      onPaste={(e) => {
        const t = e.clipboardData.getData("text");
        if (!isPasteableWholePrice(allowNegative ? t.replace(/^-/, "") : t)) e.preventDefault();
        onPaste?.(e);
      }}
    />
  );
}
