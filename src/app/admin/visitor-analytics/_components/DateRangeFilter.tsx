"use client";

import { Button, DatePicker, Select } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { PRESET_OPTIONS, REPORT_TIMEZONE, isDateSelectable, isDefaultSelection, validateCustomRange, type DateSelection, type PresetValue } from "@/lib/visitorAnalytics";

// Preset + custom range. Dates are calendar days in Asia/Dhaka. An invalid custom range is never sent to the API.
export default function DateRangeFilter({ value, onChange, onReset }: { value: DateSelection; onChange: (v: DateSelection) => void; onReset: () => void }) {
  const custom = value.preset === "custom";
  const error = custom && value.from && value.to ? validateCustomRange(value.from, value.to) : null;
  const rangeValue: [Dayjs, Dayjs] | null = value.from && value.to ? [dayjs(value.from), dayjs(value.to)] : null;

  return (
    <div className="flex flex-wrap items-start gap-3">
      <div>
        <label htmlFor="va-preset" className="mb-1 block text-xs font-medium text-gray-600">Period</label>
        <Select
          id="va-preset"
          value={value.preset}
          style={{ minWidth: 170 }}
          options={PRESET_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          onChange={(p: PresetValue) => onChange(p === "custom" ? { preset: "custom", from: value.from, to: value.to } : { preset: p })}
        />
      </div>
      {custom && (
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-600">Dates (inclusive)</label>
          <DatePicker.RangePicker
            value={rangeValue}
            allowClear={false}
            format="DD MMM YYYY"
            status={error ? "error" : undefined}
            // a day in the future / before 2024 is not selectable, and once the first day is picked the other end must stay within the API maximum
            disabledDate={(d, info) => !isDateSelectable(d.format("YYYY-MM-DD"), info?.from ? info.from.format("YYYY-MM-DD") : null)}
            onChange={(r) => onChange({ preset: "custom", from: r?.[0]?.format("YYYY-MM-DD"), to: r?.[1]?.format("YYYY-MM-DD") })}
          />
          {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
          {!rangeValue && <p className="mt-1 text-xs text-gray-500">Pick a start and an end date.</p>}
        </div>
      )}
      <div className="self-end">
        <Button onClick={onReset} disabled={isDefaultSelection(value)} aria-label="Reset filters to the last 7 days" data-testid="reset-filters">Reset filters</Button>
      </div>
      <p className="self-end pb-1 text-xs text-gray-500">Reporting timezone: <strong>{REPORT_TIMEZONE}</strong> (UTC+6)</p>
    </div>
  );
}
