"use client";

import { createContext, ReactNode, useContext, useMemo } from "react";
import { AttributeDef } from "@/lib/attributeEngine";

interface CatalogValue {
  /** every attribute definition the form may need (active + product's own) */
  defs: Map<string, AttributeDef>;
  list: AttributeDef[];
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  /** id of the product being edited (undefined while creating) */
  productId?: string;
}

const Ctx = createContext<CatalogValue | null>(null);

export function AttributeCatalogProvider({
  list,
  isLoading,
  isError,
  refetch,
  productId,
  children,
}: {
  list: AttributeDef[];
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  productId?: string;
  children: ReactNode;
}) {
  const value = useMemo<CatalogValue>(
    () => ({
      defs: new Map(list.map((d) => [d.id, d])),
      list,
      isLoading,
      isError,
      refetch,
      productId,
    }),
    [list, isLoading, isError, refetch, productId],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAttributeCatalogContext(): CatalogValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAttributeCatalogContext must be used inside AttributeCatalogProvider");
  return v;
}
