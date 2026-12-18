// src/types/sizechart.ts (অথবা তোমার প্রজেক্টের যথোপযুক্ত টাইপ ফোল্ডারে রাখো)
import { z } from "zod";

export const sizeChartSchema = z.object({
  title: z.string().min(1, "Size chart title is required"),
  image: z.any().optional(),
  metadata: z.any().optional(),
  isActive: z.boolean().default(true),
});

export type SizeChartFormData = z.infer<typeof sizeChartSchema>;
