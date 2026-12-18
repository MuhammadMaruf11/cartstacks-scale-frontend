/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Upload, Button, Table, Tag, Alert, Popconfirm, Progress } from "antd";
import ProductCsvFieldGuide from "./ProductCsvFieldGuide";
import { hasProblems, outcomeText, previewItems, resultItems, type SummaryItem } from "@/lib/productImportSummary";
import toast from "react-hot-toast";
import { MdUpload, MdDownload } from "react-icons/md";
import endpoints from "@/lib/endpoints";
import { apiErrorMessage } from "@/lib/apiError";
import { usePermissions } from "@/hooks/usePermissions";
import {
  useProductImportHistory,
  useProductImportPreview,
  useProductImportRun,
} from "@/hooks/useProductImports";
import { ProductImportBatch, productImportService } from "@/services/bulkUploadService";
import { deriveProductImportAccess } from "@/lib/productImportAccess";
import {
  PRODUCT_IMPORT_BATCH_COLOR,
  PRODUCT_IMPORT_BATCH_LABEL,
  PRODUCT_IMPORT_ROW_COLOR,
  PRODUCT_IMPORT_ROW_LABEL,
  productImportActions,
} from "@/lib/productImportStatus";

const TONE: Record<string, string> = {
  neutral: "border-gray-200 bg-white text-gray-700",
  good: "border-green-200 bg-green-50 text-green-800",
  info: "border-cyan-200 bg-cyan-50 text-cyan-800",
  bad: "border-red-200 bg-red-50 text-red-700",
};

export default function BulkUploadPage() {
  const { hasPermission, isLoading: permsLoading } = usePermissions();
  const { canImport } = deriveProductImportAccess(hasPermission);
  const [file, setFile] = useState<File | null>(null);
  const [batch, setBatch] = useState<ProductImportBatch | null>(null);
  const [histPage, setHistPage] = useState(1);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Re-evaluate the ten-minute recovery window while this page stays open.
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const preview = useProductImportPreview();
  const confirm = useProductImportRun("confirm");
  const retry = useProductImportRun("retry");
  const discard = useProductImportRun("discard");
  const open = useProductImportRun("detail");
  const history = useProductImportHistory(histPage, canImport);
  const busy = preview.isPending || confirm.isPending || retry.isPending || discard.isPending;

  if (!permsLoading && !canImport) {
    return (
      <div className="admin-card">
        <Alert
          type="warning"
          showIcon
          title="You do not have permission to import products"
          description="Ask a Super Admin to grant the “Bulk import products from CSV” permission (products.import) to your role."
        />
      </div>
    );
  }

  const download = (path: string, name: string) =>
    productImportService.download(path, name).catch((err) => toast.error(apiErrorMessage(err, "Download failed")));

  const runPreview = async () => {
    if (!file) return toast.error("Choose a CSV file first");
    const b = await preview.mutateAsync(file).catch(() => null);
    if (b) setBatch(b);
  };
  const runAction = async (m: typeof confirm, id: string, done?: string) => {
    const b = await m.mutateAsync(id).catch(() => null);
    if (b) {
      setBatch(b);
      if (done) {
        if (b.status === "COMPLETED_WITH_ERRORS") {
          toast.error(`${done}: ${b.createdRows} created, ${b.updatedRows} updated, ${b.failedRows} failed, ${b.invalidRows} invalid, ${b.validRows} still ready.`);
        } else if (b.status === "PROCESSING") {
          toast.error("The import is still processing or its lease was taken over. Refresh the batch status before retrying.");
        } else {
          toast.success(`${done}: ${b.createdRows} created, ${b.updatedRows} updated, ${b.skippedRows} unchanged.`);
        }
      }
    }
  };

  const actions = batch ? productImportActions(batch, nowMs) : null;
  const rowsData = batch?.rows ?? [];

  return (
    <div className="space-y-5">
      <div className="admin-page-header">
        <div className="min-w-0 flex-1">
          <h1 className="admin-page-title">Bulk Product Import</h1>
          <p className="admin-page-desc">
            Upload a CSV, review every row, then confirm. A product whose SKU already exists is updated (never
            duplicated); a new SKU creates a product. An import never changes an existing stock quantity or writes a stock movement — use Inventory for that. A newly created variation only gets a zero-quantity inventory row.
          </p>
        </div>
        <div className="flex gap-2">
          <Button icon={<MdDownload />} onClick={() => download(endpoints.products.import.template, "cartstacks-scale-products-template.csv")}>
            Download template
          </Button>
          <Button icon={<MdDownload />} onClick={() => download(endpoints.products.import.sample, "cartstacks-scale-products-sample.csv")}>
            Download sample
          </Button>
        </div>
      </div>

      <div className="admin-card">
        <h2 className="font-semibold mb-3">Field guide</h2>
        <ProductCsvFieldGuide />
        <p className="mt-3 text-sm text-text-secondary">
          Want to edit what you already have? Use <strong>Export CSV</strong> on the{" "}
          <Link href="/admin/products" className="underline">Product List</Link>, change the file, and upload it here.
        </p>
      </div>

      <div className="admin-card">
        <h2 className="font-semibold mb-3">1. Upload &amp; preview</h2>
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
          <Upload
            beforeUpload={(f) => {
              setFile(f);
              return false;
            }}
            maxCount={1}
            accept=".csv"
            onRemove={() => setFile(null)}
          >
            <Button icon={<MdUpload className="text-lg" />} size="large">Choose CSV file</Button>
          </Upload>
          <Button type="primary" size="large" disabled={!file || busy} loading={preview.isPending} onClick={runPreview}>
            Upload &amp; preview (no changes made)
          </Button>
        </div>
      </div>

      {batch && (
        <div className="admin-card space-y-4">
          <div className="flex flex-wrap items-center gap-2 justify-between">
            <h2 className="font-semibold">
              {batch.status === "PREVIEWED" ? "2. Review & confirm" : "Import result"} — {batch.fileName}{" "}
              <Tag color={PRODUCT_IMPORT_BATCH_COLOR[batch.status]}>{PRODUCT_IMPORT_BATCH_LABEL[batch.status] ?? batch.status}</Tag>
            </h2>
            <div className="flex flex-wrap gap-2">
              {hasProblems(batch) && (
                <Button icon={<MdDownload />} onClick={() => download(endpoints.products.import.errorReport(batch.id), "error-report.csv")}>
                  Download error report
                </Button>
              )}
              {actions?.hasFailedDownload && (
                <Button icon={<MdDownload />} onClick={() => download(endpoints.products.import.failedRows(batch.id), "failed-rows.csv")}>
                  Download failed rows (to fix &amp; re-upload)
                </Button>
              )}
              {actions?.canRetry && (
                <Button loading={retry.isPending} disabled={busy} onClick={() => runAction(retry, batch.id, "Retry finished")}>
                  {batch.status === "PROCESSING" ? "Recover & retry" : "Retry failed rows"}
                </Button>
              )}
              {actions?.canDiscard && (
                <Popconfirm title="Discard this preview?" onConfirm={() => runAction(discard, batch.id)}>
                  <Button disabled={busy}>Discard</Button>
                </Popconfirm>
              )}
              {actions?.canConfirm && (
                <Popconfirm
                  title={`Import ${batch.validRows} product(s)?`}
                  description="Products are created or updated now. Invalid rows are skipped."
                  onConfirm={() => runAction(confirm, batch.id, "Import finished")}
                >
                  <Button type="primary" loading={confirm.isPending} disabled={busy}>
                    Confirm import ({batch.validRows})
                  </Button>
                </Popconfirm>
              )}
            </div>
          </div>

          {batch.status === "PROCESSING" && !actions?.canRetry && (
            <Alert
              type="info"
              showIcon
              title="Import is marked as running"
              description="If the worker stopped unexpectedly, recovery becomes available after its ten-minute heartbeat lease expires. You can reopen this batch from history to refresh its status."
            />
          )}
          {batch.status === "PROCESSING" && actions?.canRetry && (
            <Alert
              type="warning"
              showIcon
              title="The import heartbeat lease has expired"
              description="The server allows recovery now. Use Recover & retry to resume unfinished rows; completed rows are not re-imported."
            />
          )}

          {(confirm.isPending || retry.isPending) && (
            <div>
              <Progress percent={100} status="active" showInfo={false} />
              <p className="text-sm text-text-secondary">Importing… please keep this page open.</p>
            </div>
          )}

          {(batch.warnings ?? []).map((w, i) => (
            <Alert key={i} type="warning" showIcon title={w} />
          ))}

          {(() => {
            const o = outcomeText(batch);
            return <Alert type={o.tone} showIcon title={o.text} data-testid="import-outcome" />;
          })()}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" data-testid="import-summary">
            {(batch.status === "PREVIEWED" ? previewItems(batch) : resultItems(batch)).map((it: SummaryItem) => (
              <div key={it.key} title={it.hint} className={`rounded-lg border px-3 py-2 ${TONE[it.tone]}`}>
                <div className="text-xl font-semibold leading-tight">{it.value}</div>
                <div className="text-xs">{it.label}</div>
              </div>
            ))}
          </div>

          {batch.status === "PREVIEWED" && batch.invalidRows > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span>Correct the file and upload it again — nothing has been imported.</span>
              <Button
                size="small"
                disabled={busy}
                onClick={async () => {
                  await discard.mutateAsync(batch.id).catch(() => null);
                  setBatch(null);
                  setFile(null);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                Discard &amp; upload a corrected file
              </Button>
            </div>
          )}

          <Table
            size="small"
            rowKey="id"
            dataSource={rowsData}
            pagination={{ pageSize: 20, showSizeChanger: false }}
            scroll={{ x: true }}
            columns={[
              { title: "Line(s)", dataIndex: "lines", width: 90, render: (l: number[]) => l?.join(", ") },
              { title: "SKU", dataIndex: "productSku", render: (v: string) => v ?? "—" },
              { title: "Product", dataIndex: "productName", render: (v: string) => v ?? "—" },
              {
                title: "Action",
                dataIndex: "action",
                width: 90,
                render: (a: string) => (a ? <Tag color={a === "UPDATE" ? "cyan" : "green"}>{a === "UPDATE" ? "Update" : "Create"}</Tag> : "—"),
              },
              {
                title: "Status",
                dataIndex: "status",
                width: 120,
                render: (st: string) => <Tag color={PRODUCT_IMPORT_ROW_COLOR[st]}>{PRODUCT_IMPORT_ROW_LABEL[st] ?? st}</Tag>,
              },
              {
                title: "Details",
                dataIndex: "errors",
                render: (e: string[] | null) =>
                  e?.length ? (
                    <ul className="m-0 pl-4 text-red-600">
                      {e.map((m, i) => (
                        <li key={i}>{m}</li>
                      ))}
                    </ul>
                  ) : null,
              },
            ]}
          />
          {batch.status !== "PREVIEWED" && batch.status !== "PROCESSING" && (
            <Link href="/admin/products/list">View product list</Link>
          )}
        </div>
      )}

      <div className="admin-card">
        <h2 className="font-semibold mb-3">Import history</h2>
        {history.isError && (
          <Alert
            className="mb-3"
            type="error"
            showIcon
            title="Could not load import history"
            action={<Button size="small" onClick={() => history.refetch()}>Try again</Button>}
          />
        )}
        <Table
          size="small"
          rowKey="id"
          loading={history.isLoading}
          dataSource={history.data?.items ?? []}
          scroll={{ x: true }}
          pagination={{ current: histPage, pageSize: 10, total: history.data?.total ?? 0, showSizeChanger: false, onChange: setHistPage }}
          columns={[
            { title: "Date", dataIndex: "createdAt", render: (d: string) => new Date(d).toLocaleString() },
            { title: "File", dataIndex: "fileName" },
            { title: "Status", dataIndex: "status", render: (st: string) => <Tag color={PRODUCT_IMPORT_BATCH_COLOR[st]}>{PRODUCT_IMPORT_BATCH_LABEL[st] ?? st}</Tag> },
            { title: "Products", dataIndex: "totalProducts" },
            { title: "Created", dataIndex: "createdRows" },
            { title: "Updated", dataIndex: "updatedRows" },
            { title: "Skipped", dataIndex: "skippedRows" },
            { title: "Failed", dataIndex: "failedRows" },
            { title: "Invalid", dataIndex: "invalidRows" },
            {
              title: "",
              key: "a",
              render: (_: unknown, b: ProductImportBatch) => {
                const a = productImportActions(b, nowMs);
                return (
                  <div className="flex gap-2 flex-wrap">
                    <Button size="small" loading={open.isPending} onClick={() => runAction(open, b.id)}>View</Button>
                    {a.hasFailedDownload && (
                      <Button size="small" onClick={() => download(endpoints.products.import.failedRows(b.id), "failed-rows.csv")}>Failed rows</Button>
                    )}
                    {a.canRetry && (
                      <Button size="small" disabled={busy} onClick={() => runAction(retry, b.id, "Retry finished")}>{b.status === "PROCESSING" ? "Recover" : "Retry"}</Button>
                    )}
                  </div>
                );
              },
            },
          ]}
        />
      </div>
    </div>
  );
}
