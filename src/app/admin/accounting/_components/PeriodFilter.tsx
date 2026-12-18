"use client";

import { DatePicker } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import type { Period } from "@/services/accountingService";

const { RangePicker } = DatePicker;
const YMD = "YYYY-MM-DD";

/**
 * Inclusive Dhaka-date range. Nothing selected = the server default (last 30
 * days ending today in Dhaka), shown in the placeholder. The picked CALENDAR
 * dates are sent as-is, so the browser's time zone never shifts a day.
 */
export function PeriodFilter({
  value,
  onChange,
  serverPeriod,
}: {
  value: Period;
  onChange: (p: Period) => void;
  serverPeriod?: { from: string; to: string };
}) {
  const range: [Dayjs, Dayjs] | null = value.from && value.to ? [dayjs(value.from), dayjs(value.to)] : null;
  const today = dayjs();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <RangePicker
        value={range}
        allowClear
        format={YMD}
        placeholder={serverPeriod ? [serverPeriod.from, serverPeriod.to] : ["Last 30 days", "today"]}
        presets={[
          { label: "Today", value: [today, today] },
          { label: "Last 7 days", value: [today.subtract(6, "day"), today] },
          { label: "This month", value: [today.startOf("month"), today] },
          { label: "Last month", value: [today.subtract(1, "month").startOf("month"), today.subtract(1, "month").endOf("month")] },
        ]}
        onChange={(v) => onChange(v?.[0] && v?.[1] ? { from: v[0].format(YMD), to: v[1].format(YMD) } : {})}
        disabledDate={(d) => d.isAfter(dayjs().add(1, "day"), "day")}
      />
      <span className="text-xs text-text-secondary/70">
        {serverPeriod ? `Showing ${serverPeriod.from} → ${serverPeriod.to} (Asia/Dhaka)` : "Dates are Asia/Dhaka calendar days"}
      </span>
    </div>
  );
}
