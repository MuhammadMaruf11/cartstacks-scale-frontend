export function visitorDataCsv(dataset: string, records: unknown[], range: { fromDate: string; toDate: string }, count: number) {
  const cell = (value: unknown) => {
    let text = typeof value === "object" && value !== null ? JSON.stringify(value) : String(value ?? "");
    if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  const rows = records as Array<Record<string, unknown>>;
  const keys = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const lines = [
    ["CartStacks Scale Visitor Analytics Export", `dataset=${dataset}`, `from=${range.fromDate}`, `to=${range.toDate}`, `recordCount=${count}`, "complete=true"].map(cell).join(","),
    keys.map(cell).join(","),
    ...rows.map((row) => keys.map((key) => cell(row[key])).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}`;
}
