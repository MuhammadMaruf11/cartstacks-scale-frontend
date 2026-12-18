
export interface ProductProps {
  id?: string;
  slug?: string;
  sku?: string;
  name?: string;
  price?: number;
  costPrice?: number;
  stockQty?: number;
  image?: string;
  isActive: boolean;
  category?: string;
  featured: boolean;
  updatedAt: string;
  defaultVariationId?: string;
  /** Mini Phase 06: number of variations in the list row (undefined = unknown). 2+ opens Quick View, 1 adds directly. */
  variationCount?: number;
  /** Mini Phase 06: true when at least one variation has stock (undefined = unknown). */
  inStock?: boolean;
  weight?: number;
}
