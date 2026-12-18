import { z } from "zod";

export const categorySchema = z.object({
  name: z.string().min(1, "Category name is required"),
  slug: z.string().min(1, "Slug is required"),

  description: z.string().nullable().optional(),
  image: z.string().nullable().optional(), 
  imageFile: z.any().optional(), 
  parentId: z.string().nullable().optional(),

  isActive: z.boolean(),
  sortOrder: z.number().int(),

  seoTitle: z.string().nullable().optional(),
  seoDescription: z.string().nullable().optional(),
  canonicalUrl: z
    .string()
    .trim()
    .refine((v) => v === "" || /^https?:\/\/[^\s]+$/i.test(v), "Enter an absolute http(s) URL")
    .nullable()
    .optional(),
});

export type CategoryFormData = z.infer<typeof categorySchema>;
