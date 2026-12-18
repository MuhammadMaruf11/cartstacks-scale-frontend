/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Alert, Button, Collapse, Tag } from "antd";
import toast from "react-hot-toast";
import { MdDownload } from "react-icons/md";
import { HistDefaults, formatBytes, jsonFileContent, sampleToNdjson } from "@/lib/historicalOrderImport";
import { useHistSample } from "@/hooks/useHistoricalOrderImport";

function save(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function GuidePanel({ defaults }: { defaults: HistDefaults | undefined }) {
  const sample = useHistSample();
  const download = async (kind: "bundle" | "array" | "ndjson") => {
    try {
      const s: any = await sample.mutateAsync();
      if (kind === "bundle") save("cartstacks-scale-historical-sample-bundle.json", jsonFileContent(s), "application/json");
      else if (kind === "ndjson") save("cartstacks-scale-historical-sample.ndjson", sampleToNdjson(s), "application/x-ndjson");
      else {
        const nd = sampleToNdjson(s).trim().split("\n").map((l) => JSON.parse(l));
        save("cartstacks-scale-historical-sample-array.json", jsonFileContent(nd), "application/json");
      }
    } catch {
      toast.error("Could not build the sample file");
    }
  };
  const L = defaults?.limits;

  return (
    <div className="rounded border p-4 space-y-3">
      <ol className="m-0 grid gap-3 pl-0 text-sm sm:grid-cols-4" style={{ listStyle: "none" }}>
        <li><b>1. Prepare</b><div className="text-gray-500">Export your old shop&apos;s orders (and, if you can, items, customers, payments) as JSON.</div></li>
        <li><b>2. Describe &amp; upload</b><div className="text-gray-500">Name the old system, adjust column and status names if needed, choose the file.</div></li>
        <li><b>3. Review the preview</b><div className="text-gray-500">Every order is checked. Nothing is imported yet.</div></li>
        <li><b>4. Confirm</b><div className="text-gray-500">Only ready orders are imported, original dates kept. Imported orders are read-only history.</div></li>
      </ol>

      <div className="flex flex-wrap gap-2">
        <Button icon={<MdDownload />} loading={sample.isPending} onClick={() => download("bundle")}>Sample: JSON bundle</Button>
        <Button icon={<MdDownload />} loading={sample.isPending} onClick={() => download("array")}>Sample: JSON array</Button>
        <Button icon={<MdDownload />} loading={sample.isPending} onClick={() => download("ndjson")}>Sample: NDJSON</Button>
      </div>
      <p className="m-0 text-xs text-gray-500">The samples are made-up data. Importing one is safe: use source key <code>sample</code> to try the workflow.</p>

      <Collapse
        items={[{
          key: "formats", label: "Accepted file formats and what each should contain",
          children: (
            <div className="space-y-3 text-sm">
              <div><Tag color="blue">JSON bundle</Tag> One object with a list per table: <code>orders</code> (required) and optionally <code>orderItems</code>, <code>customers</code>, <code>addresses</code>, <code>products</code>, <code>variations</code>, <code>payments</code>, <code>shipments</code>. Rows are joined by their ids (e.g. <code>order_id</code>, <code>customer_id</code>).</div>
              <div><Tag color="blue">JSON array</Tag> A list of orders. Items, payments and shipment may be nested inside each order (<code>items</code>, <code>payments</code>, <code>shipments</code>, <code>customer</code>).</div>
              <div><Tag color="blue">NDJSON</Tag> One order per line, each line a complete JSON object (nested the same way). Good for very large exports.</div>
              <ul className="list-disc pl-5 text-gray-600">
                <li>Required per order: an id, an order date, a status and amounts that add up (subtotal − discount + shipping + fee = total).</li>
                <li>Missing customers, addresses or products are warnings, not errors: the order is kept with what the file contains.</li>
                <li>Orders already imported (same source key and legacy id, or same order number) are skipped as duplicates. Nothing is ever overwritten.</li>
              </ul>
              {L && (
                <div className="text-gray-600">
                  Limits on this server: file up to <b>{formatBytes(L.maxBytes)}</b>, up to <b>{L.maxOrders.toLocaleString()}</b> orders, <b>{L.maxLinesPerOrder}</b> items per order, <b>{L.maxRecords.toLocaleString()}</b> records in total.
                  Larger exports should be split into several files (the same source key is fine).
                </div>
              )}
            </div>
          ),
        }]}
      />
      <Alert
        type="info" showIcon
        title="Safe by design"
        description={
          <ul className="m-0 list-disc pl-5">
            {(defaults?.guarantees ?? [
              "No stock is deducted or restored, now or when the order status is changed later",
              "No customer e-mail or notification is sent",
              "No payment is processed and no courier is booked",
              "Existing orders are never overwritten",
            ]).map((g) => <li key={g}>{g}</li>)}
            <li>Imported historical orders cannot be edited, deleted or changed afterwards.</li>
          </ul>
        }
      />
    </div>
  );
}
