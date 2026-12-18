/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { saveVariationPrice, saveVariationStock } from "@/services/productInlineEditService";
import { replaceProductRow, type InlineKind } from "@/lib/inlineProductEdit";
import type { SavePayload } from "@/hooks/useInlineEditor";

// Mini Phase 10 - glue between the editor and the server/cache. The list is updated ONLY from the server's answer (success or a
// stale-conflict row), never optimistically. The cached query is patched in place (no refetch of the visible page, so search,
// filters, sorting, pagination and selection are untouched); every products query is only marked stale for the next visit.
export function useInlineProductSave(kind: InlineKind, productId: string, variationId: string) {
  const queryClient = useQueryClient();

  const applyProduct = useCallback(
    (product: any) => {
      queryClient.setQueriesData({ queryKey: ["products"] }, (old: any) => replaceProductRow(old, product));
      queryClient.invalidateQueries({ queryKey: ["products"], refetchType: "none" });
    },
    [queryClient],
  );

  const save = useCallback(
    (p: SavePayload) =>
      kind === "price"
        ? saveVariationPrice(productId, variationId, { price: p.value, expectedPrice: p.expected })
        : saveVariationStock(productId, variationId, { quantity: p.value, expectedQuantity: p.expected, requestId: p.requestId }),
    [kind, productId, variationId],
  );

  return { save, applyProduct };
}
