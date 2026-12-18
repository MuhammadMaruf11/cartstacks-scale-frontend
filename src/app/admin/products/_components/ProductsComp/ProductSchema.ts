/* eslint-disable @typescript-eslint/no-explicit-any */
import { z } from "zod";
import { checkVideoInput } from "@/lib/productVideo";
import { isWholePrice } from "@/lib/wholePrice";

export const productSchema = z.object({
  name: z.string().min(1, "Product name is required"),
  slug: z.string().min(1, "Slug is required"),
  sku: z.string().optional(),
  categoryId: z.string().optional(),
  sizeChartId: z.string().optional(),
  // PRODUCT & CATALOG PHASE, section C3
  brandId: z.string().optional(),
  storeIds: z.array(z.string()).optional().default([]),
  shortDescription: z.string().optional(),
  longDescription: z.string().optional(),
  hasWarranty: z.boolean().default(false),
  warrantyMonths: z.number().min(1).optional(),
  isActive: z.boolean().default(true),
  // DRAFT / PUBLISHED (section C1) — defaults to true (published),
  // matching isActive's own "on unless told otherwise" default and the
  // backend's own create()-time default for the same reason (see that
  // field's comment in products.service.ts).
  isPublished: z.boolean().default(true),
  isNew: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  isBestSelling: z.boolean().default(false),
  // DYNAMIC ATTRIBUTE ENGINE — attributes selected for this product. Variation
  // attributes carry no value here (values live on each variation);
  // specification attributes carry optionIds (option-based) or value.
  attributes: z
    .array(
      z.object({
        attributeId: z.string(),
        optionIds: z.array(z.string()).optional(),
        value: z.custom<any>().optional(),
      }),
    )
    .default([]),
  // ProductSchema.ts
  variations: z
    .array(
      z.object({
        id: z.string().optional(),
        sku: z.string().optional(),
        price: z.number().refine((n) => isWholePrice(n), "Price must be a whole number (no decimals)"),
        // Store's own cost — optional since a brand-new variant may not
        // have a recorded purchase yet.
        purchasePrice: z
          .number()
          .refine((n) => isWholePrice(n), "Purchase price must be a whole number (no decimals)")
          .optional(),
        discountType: z
          .enum(["FLAT", "PERCENTAGE", "NONE"])
          .optional()
          .default("NONE"),
        discountValue: z.number().min(0).optional().default(0),
        salePrice: z
          .number()
          .refine((n) => isWholePrice(n), "Sale price must be a whole number (no decimals)")
          .optional(),
        // MINI PHASE 00B - manual final price (whole, >= 0); absent/null = the automatic one. The server re-validates it.
        finalPriceOverride: z
          .number()
          .refine((n) => isWholePrice(n), "Final price must be a whole number (no decimals)")
          .nullable()
          .optional(),
        stock: z.number().min(0, "Stock must be positive"),

        // DYNAMIC ATTRIBUTE ENGINE — this variation's value for each of the
        // product's variation attributes (replaces colorId/sizeId/unitId).
        attributeValues: z
          .array(
            z.object({
              attributeId: z.string(),
              optionId: z.string().optional(),
              value: z.custom<any>().optional(),
            }),
          )
          .default([]),

        weight: z.number().optional(),
        image: z.custom<any>().optional(),
      }),
    )
    .default([]),
  thumbnail: z.custom<any>().optional(),
  gallery: z.array(z.custom<any>()).default([]),
  videoUrl: z
    .string()
    .url("Must be a valid URL")
    // Phase 02: a YouTube-host link must name a real video; no credentials; max length.
    .refine((v) => checkVideoInput(v).state !== "invalid", {
      message: "Enter a valid video link (YouTube watch / youtu.be link, or a direct video URL).",
    })
    .optional()
    .or(z.literal("")),
  seo: z.object({
    metaTitle: z.string().optional(),
    metaDescription: z.string().optional(),
    metaTags: z.array(z.string()).default([]),
    metaImage: z.custom<any>().optional(),
    canonicalUrl: z
      .string()
      .trim()
      .refine((v) => v === "" || /^https?:\/\/[^\s]+$/i.test(v), "Enter an absolute http(s) URL")
      .optional(),
  }),
});
