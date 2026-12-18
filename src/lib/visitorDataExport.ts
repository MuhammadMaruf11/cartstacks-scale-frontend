export const VISITOR_EXPORT_DATASETS = ["visitors", "sessions", "page_views", "events", "campaign_attribution", "product_interactions"] as const;
export type VisitorExportDataset = typeof VISITOR_EXPORT_DATASETS[number];

export interface VisitorExportApi {
  dataExportPage(params: Record<string, string>, signal?: AbortSignal): Promise<unknown>;
}

interface VisitorExportPage {
  success: boolean;
  dataset: string;
  data: unknown[];
  range: { fromDate: string; toDate: string; timezone: string };
  meta: { total: number; totalPages: number };
}

function isExportPage(value: unknown): value is VisitorExportPage {
  if (!value || typeof value !== "object") return false;
  const page = value as Partial<VisitorExportPage>;
  return page.success === true && typeof page.dataset === "string" && Array.isArray(page.data)
    && !!page.range && typeof page.range.fromDate === "string" && typeof page.range.toDate === "string" && typeof page.range.timezone === "string"
    && !!page.meta && Number.isInteger(page.meta.total) && Number.isInteger(page.meta.totalPages);
}

export async function buildVisitorDataExport(
  dateParams: Record<string, string>,
  api: VisitorExportApi,
  signal?: AbortSignal,
  requestedDatasets: readonly VisitorExportDataset[] = VISITOR_EXPORT_DATASETS,
) {
  const datasets: Record<string, unknown[]> = {};
  const counts: Record<string, number> = {};
  let range: { fromDate: string; toDate: string; timezone: string } | null = null;
  for (const dataset of requestedDatasets) {
    const records: unknown[] = [];
    let expectedTotal: number | null = null;
    let totalPages = 0;
    for (let page = 1; page <= 101; page++) {
      if (signal?.aborted) throw new DOMException("Export cancelled", "AbortError");
      const response = await api.dataExportPage({ ...dateParams, dataset, page: String(page), pageSize: "100" }, signal);
      if (!isExportPage(response) || response.dataset !== dataset) throw new Error("Unexpected visitor data export response");
      const body = response;
      const currentRange = { fromDate: String(body.range.fromDate), toDate: String(body.range.toDate), timezone: String(body.range.timezone) };
      if (range && (range.fromDate !== currentRange.fromDate || range.toDate !== currentRange.toDate || range.timezone !== currentRange.timezone)) throw new Error("Date range changed during export. Retry the export.");
      range = currentRange;
      if (expectedTotal !== null && expectedTotal !== body.meta.total) throw new Error("Visitor data changed during export. Retry the export.");
      expectedTotal = Number(body.meta.total);
      totalPages = Number(body.meta.totalPages);
      if (!Number.isInteger(expectedTotal) || expectedTotal < 0 || !Number.isInteger(totalPages) || totalPages < 1) throw new Error("Invalid visitor data export counts");
      records.push(...body.data);
      if (page >= totalPages) break;
      if (page === 101) throw new Error("This export exceeds the safe page limit. Choose a shorter date range.");
    }
    const ids = records.map((row) => row && typeof row === "object" && "id" in row ? (row as { id?: unknown }).id : undefined);
    if (ids.some((id) => typeof id !== "string" || !id) || records.length !== expectedTotal || new Set(ids).size !== records.length) throw new Error(`Incomplete ${dataset} export (${records.length} of ${expectedTotal} records). Retry or choose a shorter range.`);
    datasets[dataset] = records;
    counts[dataset] = records.length;
  }
  if (!range) throw new Error("No visitor data range was returned");
  return {
    format: "bikubuy-visitor-data-export",
    version: 1,
    generatedAt: new Date().toISOString(),
    range,
    counts,
    integrity: { complete: true, uniqueRecordIds: true, note: "IDs are pseudonymous database join keys; browser visitor/session keys and customer IDs are excluded." },
    datasets,
  };
}
