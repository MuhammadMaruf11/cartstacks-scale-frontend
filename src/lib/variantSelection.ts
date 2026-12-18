/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react-hooks/refs */
// DYNAMIC ATTRIBUTE ENGINE — storefront side. Replaces the hardcoded
// color/size axes in ProductRight / QuickViewModal / VariantModal with axes
// derived from whatever variation attributes a product actually uses.
//
// Public variations carry `attributeValues`:
//   { attributeId, optionId?, customValue?, option?: {id,label,colorHex,imageUrl},
//     attribute?: {id,name,inputType,sortOrder} }
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface PublicAttributeValue {
  attributeId: string;
  optionId?: string | null;
  customValue?: string | null;
  option?: {
    id: string;
    label: string;
    colorHex?: string | null;
    imageUrl?: string | null;
  } | null;
  attribute?: {
    id: string;
    name: string;
    inputType?: string;
    sortOrder?: number;
  } | null;
}

export interface SelectableVariation {
  id: string;
  attributeValues?: PublicAttributeValue[] | null;
  inventory?: { quantity: number } | null;
  [key: string]: any;
}

export interface AxisValue {
  key: string;
  label: string;
  colorHex?: string | null;
  imageUrl?: string | null;
}

export interface VariantAxis {
  attributeId: string;
  name: string;
  inputType?: string;
  values: AxisValue[];
}

const keyOf = (av: PublicAttributeValue) => av.optionId ?? av.customValue ?? "";
const labelOfValue = (av: PublicAttributeValue) =>
  av.option?.label ?? av.customValue ?? "";

export function buildAxes(variations: SelectableVariation[]): VariantAxis[] {
  const axes = new Map<string, VariantAxis & { sort: number }>();
  for (const v of variations) {
    for (const av of v.attributeValues ?? []) {
      const key = keyOf(av);
      if (!key) continue;
      let axis = axes.get(av.attributeId);
      if (!axis) {
        axis = {
          attributeId: av.attributeId,
          name: av.attribute?.name ?? "Option",
          inputType: av.attribute?.inputType,
          sort: av.attribute?.sortOrder ?? 0,
          values: [],
        };
        axes.set(av.attributeId, axis);
      }
      if (!axis.values.some((x) => x.key === key)) {
        axis.values.push({
          key,
          label: labelOfValue(av),
          colorHex: av.option?.colorHex,
          imageUrl: av.option?.imageUrl,
        });
      }
    }
  }

  // কালার বা অপশনগুলোর জন্য আপনার পছন্দমতো ফিক্সড অর্ডার বা সর্টিং লিস্ট
  const customColorOrder = [
    "random",
    "black",
    "white",
    "red",
    "blue",
    "green",
    "multicolor",
  ];

  return [...axes.values()]
    .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name))
    .map(({ sort: _sort, ...axis }) => {
      // প্রতিটি অ্যাক্সিসের ভ্যালুগুলোকে এখানে সর্ট করে নেওয়া হচ্ছে
      const sortedValues = [...axis.values].sort((a, b) => {
        const indexA = customColorOrder.indexOf(a.label.toLowerCase().trim());
        const indexB = customColorOrder.indexOf(b.label.toLowerCase().trim());

        if (indexA !== -1 && indexB !== -1) return indexA - indexB;
        if (indexA !== -1) return -1;
        if (indexB !== -1) return 1;

        return a.label.localeCompare(b.label);
      });

      return {
        ...axis,
        values: sortedValues,
      };
    });
}

export function selectionOf(
  variation: SelectableVariation | undefined,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const av of variation?.attributeValues ?? []) {
    const k = keyOf(av);
    if (k) out[av.attributeId] = k;
  }
  return out;
}

function matches(
  v: SelectableVariation,
  selection: Record<string, string>,
  axes: VariantAxis[],
  only?: string[],
): boolean {
  const own = selectionOf(v);
  return axes
    .filter((a) => !only || only.includes(a.attributeId))
    .every((a) => own[a.attributeId] === selection[a.attributeId]);
}

/** "Black / M" label for a variation ("Default" when it has no attributes). */
export function variantLabel(
  variation: SelectableVariation | undefined,
  axes: VariantAxis[],
): string {
  if (!variation) return "Default";
  const own = selectionOf(variation);
  const parts = axes
    .map((a) => a.values.find((x) => x.key === own[a.attributeId])?.label)
    .filter(Boolean);
  return parts.join(" / ") || "Default";
}

export function useVariantSelection<V extends SelectableVariation>(
  variations: V[],
  initialVariationId?: string,
) {
  const axes = useMemo(() => buildAxes(variations), [variations]);
  const [selection, setSelection] = useState<Record<string, string>>({});

  // (Re)initialise from a known variation (cart line, default variation ...).
  // Keyed on the id ONLY: when live price/stock data replaces `variations`
  // (same ids, new numbers) the customer's current selection must survive.
  const variationsRef = useRef(variations);
  variationsRef.current = variations;
  useEffect(() => {
    if (!initialVariationId) return;
    const current = variationsRef.current.find(
      (v) => v.id === initialVariationId,
    );
    if (current) setSelection(selectionOf(current));
  }, [initialVariationId]);

  const select = useCallback(
    (attributeId: string, key: string) =>
      setSelection((cur) => ({ ...cur, [attributeId]: key })),
    [],
  );

  const missingAxes = axes.filter((a) => !selection[a.attributeId]);

  const selected: V | undefined = useMemo(() => {
    if (variations.length === 1) return variations[0];
    if (axes.length === 0) return undefined;
    if (axes.some((a) => !selection[a.attributeId])) return undefined;
    return variations.find((v) => matches(v, selection, axes));
  }, [variations, axes, selection]);

  /** Is a value still purchasable given the OTHER axes already chosen? */
  const isAvailable = useCallback(
    (attributeId: string, key: string) => {
      const others = axes
        .filter(
          (a) => a.attributeId !== attributeId && selection[a.attributeId],
        )
        .map((a) => a.attributeId);
      const probe = { ...selection, [attributeId]: key };
      return variations.some(
        (v) =>
          matches(v, probe, axes, [attributeId, ...others]) &&
          (v.inventory?.quantity ?? 0) > 0,
      );
    },
    [variations, axes, selection],
  );

  return {
    axes,
    selection,
    select,
    selected,
    missingAxes,
    isAvailable,
    setSelection,
  };
}
