/* eslint-disable @typescript-eslint/no-explicit-any */
import { z } from "zod";
import { productSchema } from "./ProductSchema";

export type ProductEntityType = "category" | "sizeChart";

export interface ProductMedia {
  uid: string;
  url: string;
  name?: string;
}

// Zod schema থেকেই টাইপ এক্সট্র্যাক্ট করে নিন
export type ProductFormValues = z.infer<typeof productSchema>;

// ProductFormValues এর variations অ্যারের সিঙ্গেল আইটেমের টাইপ
// (Single source of truth — this used to also be hand-declared as a
// separate `interface ProductVariation` above, which is a duplicate
// identifier in the same module. The Zod-derived type is the one that's
// actually kept in sync with the runtime validation/shape — e.g. it already
// includes `purchasePrice` — so the stale hand-written interface, which
// could silently drift out of sync with the real form schema, was removed.)
export type ProductVariation = ProductFormValues["variations"][number];
