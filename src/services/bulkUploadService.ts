import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { readBlobError, type ExportRequestBody } from "@/lib/productExport";

export interface BulkUploadRowResult {
  rows: number[];
  productName: string;
  status: "ok" | "error";
  message?: string;
  productId?: string;
}

export interface BulkUploadResponse {
  dryRun: boolean;
  totalRows: number;
  totalProducts: number;
  created: number;
  failed: number;
  /** Phase 11A: e.g. unsupported CSV columns that were NOT imported. */
  warnings?: string[];
  results: BulkUploadRowResult[];
}

// BULK UPLOAD (see latest audit, "Task 2") — thin wrapper around the
// backend's BulkUploadController; `dryRun` maps straight to its query
// param, which only validates/previews without creating anything.
export async function uploadProductsCsv(
  file: File,
  dryRun: boolean,
): Promise<BulkUploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await clientApi.post(
    `${endpoints.products.bulkUpload}?dryRun=${dryRun}`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );

  // ব্যাকএন্ড থেকে আসা রেসপন্সের ভেতরের data অবজেক্টটি রিটার্ন করতে হবে
  return res.data?.data || res.data;
}

// ---------------------------------------------------------------------------------------------------------------
// PHASE 11B — product CSV import (preview -> confirm -> retry, with history). All routes need products.import.
// ---------------------------------------------------------------------------------------------------------------
export interface ProductImportRow {
  id: string;
  groupIndex: number;
  lines: number[];
  productSku: string | null;
  productName: string | null;
  action: "CREATE" | "UPDATE" | null;
  status: string;
  errors: string[] | null;
  productId: string | null;
  attempts: number;
}

export interface ProductImportBatch {
  id: string;
  fileName: string;
  status: string;
  totalLines: number;
  totalProducts: number;
  validRows: number;
  invalidRows: number;
  createdRows: number;
  updatedRows: number;
  skippedRows: number;
  failedRows: number;
  warnings: string[] | null;
  /** Phase 12A: new/existing products and variations, SKU conflicts */
  summary?: ProductImportSummary | null;
  createdAt: string;
  confirmedAt: string | null;
  completedAt: string | null;
  /** Exact batch lease timestamp; used to expose recovery after the server lease expires. */
  lockedAt?: string | null;
  rows?: ProductImportRow[];
}

export interface ProductImportSummary {
  newProducts: number;
  updatedProducts: number;
  unchangedProducts: number;
  invalidProducts: number;
  newVariations: number;
  updatedVariations: number;
  unchangedVariations: number;
  skuConflicts?: number;
  failedProducts?: number;
  unprocessedProducts?: number;
}

export interface FieldGuideColumn {
  name: string;
  level: "product" | "variation" | "system";
  required: "always" | "create" | "no";
  type: string;
  description: string;
  accepted: string;
  example: string;
  clearable: boolean;
}

export interface ProductCsvFieldGuide {
  limits: { maxFileSizeLabel: string; maxRows: number; maxExportProducts: number; encoding: string; batchSize: number };
  columns: FieldGuideColumn[];
  rules: { matching: string[]; blankCells: string[]; stock: string[]; specifications: string[]; safety: string[] };
  examples: { simple: string; withVariations: string };
  reference: {
    categories: string[];
    brands: string[];
    stores: string[];
    sizeCharts: string[];
    specificationAttributes: { name: string; inputType: string; options: string[] }[];
    variationAttributes: { name: string; inputType: string; options: string[] }[];
  };
}

const unwrap = <T,>(d: any): T => (d?.data ?? d) as T; // eslint-disable-line @typescript-eslint/no-explicit-any

export const productImportService = {
  preview: async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    const res = await clientApi.post(endpoints.products.import.preview, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return unwrap<ProductImportBatch>(res.data);
  },
  list: async (params: { page: number; limit: number }) =>
    unwrap<{ items: ProductImportBatch[]; total: number }>(
      (await clientApi.get(endpoints.products.import.list, { params })).data,
    ),
  detail: async (id: string) =>
    unwrap<ProductImportBatch>((await clientApi.get(endpoints.products.import.detail(id))).data),
  confirm: async (id: string) =>
    unwrap<ProductImportBatch>((await clientApi.post(endpoints.products.import.confirm(id))).data),
  retry: async (id: string) =>
    unwrap<ProductImportBatch>((await clientApi.post(endpoints.products.import.retry(id))).data),
  discard: async (id: string) =>
    unwrap<ProductImportBatch>((await clientApi.post(endpoints.products.import.discard(id))).data),

  fieldGuide: async () => unwrap<ProductCsvFieldGuide>((await clientApi.get(endpoints.products.import.fieldGuide)).data),

  /** Phase 12A export: saves the CSV the server builds (all / selected / filtered). Throws Error(message) on failure. */
  exportProducts: async (body: ExportRequestBody): Promise<{ products: number; rows: number }> => {
    try {
      const res = await clientApi.post(endpoints.products.export, body, { responseType: "blob" });
      saveBlob(res.data as Blob, filenameFrom(res.headers["content-disposition"], "cartstacks-scale-products-export.csv"));
      return { products: Number(res.headers["x-export-products"] ?? 0), rows: Number(res.headers["x-export-rows"] ?? 0) };
    } catch (err) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = (err as any)?.response?.data;
      throw new Error(await readBlobError(data, "The export could not be created. Please try again."));
    }
  },

  /** Authenticated CSV download (template, sample, failed rows) saved through a temporary link. */
  download: async (path: string, fallbackName: string) => {
    const res = await clientApi.get(path, { responseType: "blob" });
    saveBlob(res.data as Blob, filenameFrom(res.headers["content-disposition"], fallbackName));
  },
};

function filenameFrom(contentDisposition: unknown, fallback: string): string {
  return /filename="?([^";]+)"?/.exec(String(contentDisposition ?? ""))?.[1] ?? fallback;
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
