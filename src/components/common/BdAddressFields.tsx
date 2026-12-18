"use client";
// MINI PHASE 12: the ONE Division -> District -> Thana/Upazila selector, used by both Checkout and Profile Settings.
// Controlled: the parent owns the selection (ids only) and gets the whole next selection back, with dependent levels
// already cleared (applySelectionChange). All three selects are searchable, keyboard accessible (antd Select), and
// stack into one column below the `sm` breakpoint; from `sm` up Division | District share a row and Thana/Upazila takes the next.
import { useMemo } from "react";
import { Form, Select } from "antd";
import {
  applySelectionChange,
  getDistrictsByDivision,
  getDivisions,
  getThanasByDistrict,
  type AddressLevel,
  type AddressSelection,
} from "@/lib/bdAddress";

export interface BdAddressFieldsProps {
  value: AddressSelection;
  onChange: (next: AddressSelection) => void;
  /** Show the required asterisk (checkout). The parent still owns the validation. */
  required?: boolean;
  disabled?: boolean;
  errors?: { division?: string; district?: string; thana?: string };
  /** Non-blocking note, e.g. "your saved area could not be matched". */
  notice?: string | null;
  /** Prefix for ids / data-testids so two instances on one page cannot collide. */
  idPrefix?: string;
}

const filterOption = (input: string, option?: { label?: unknown }) =>
  String(option?.label ?? "").toLowerCase().includes(input.trim().toLowerCase());

export default function BdAddressFields({
  value,
  onChange,
  required = true,
  disabled,
  errors,
  notice,
  idPrefix = "bd-address",
}: BdAddressFieldsProps) {
  const divisions = getDivisions();
  const districts = useMemo(() => getDistrictsByDivision(value.divisionId), [value.divisionId]);
  const thanas = useMemo(() => getThanasByDistrict(value.districtId), [value.districtId]);

  const thanaOptions = useMemo(() => {
    const upazilas = thanas.filter((t) => t.type === "upazila").map((t) => ({ label: t.name, value: t.id }));
    const metro = thanas.filter((t) => t.type === "metro-thana").map((t) => ({ label: t.name, value: t.id }));
    // one flat list normally; grouped only where a district has both (e.g. Dhaka city thanas + the district's upazilas)
    return metro.length > 0 && upazilas.length > 0
      ? [
          { label: "Upazilas", options: upazilas },
          { label: "City / metropolitan thanas", options: metro },
        ]
      : [...upazilas, ...metro];
  }, [thanas]);

  const change = (level: AddressLevel) => (v: string | undefined) => onChange(applySelectionChange(value, level, v));

  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2" data-testid={`${idPrefix}-fields`}>
      <Form.Item
        label="Division"
        required={required}
        labelCol={{ span: 24 }}
        className="mb-3"
        htmlFor={`${idPrefix}-division`}
        validateStatus={errors?.division ? "error" : undefined}
        help={errors?.division}
      >
        <Select
          id={`${idPrefix}-division`}
          className="w-full"
          size="large"
          showSearch
          allowClear
          disabled={disabled}
          placeholder="Select Division"
          optionFilterProp="label"
          filterOption={filterOption}
          notFoundContent="No matching division"
          listHeight={256}
          value={value.divisionId || undefined}
          onChange={change("division")}
          options={divisions.map((d) => ({ label: d.name, value: d.id }))}
        />
      </Form.Item>

      <Form.Item
        label="District"
        required={required}
        labelCol={{ span: 24 }}
        className="mb-3"
        htmlFor={`${idPrefix}-district`}
        validateStatus={errors?.district ? "error" : undefined}
        help={errors?.district}
      >
        <Select
          id={`${idPrefix}-district`}
          className="w-full"
          size="large"
          showSearch
          allowClear
          disabled={disabled || !value.divisionId}
          placeholder={value.divisionId ? "Select District" : "Select a division first"}
          optionFilterProp="label"
          filterOption={filterOption}
          notFoundContent="No matching district"
          listHeight={256}
          value={value.districtId || undefined}
          onChange={change("district")}
          options={districts.map((d) => ({ label: d.name, value: d.id }))}
        />
      </Form.Item>

      <Form.Item
        label="Thana / Upazila"
        required={required}
        labelCol={{ span: 24 }}
        className="mb-3 sm:col-span-2"
        htmlFor={`${idPrefix}-thana`}
        validateStatus={errors?.thana ? "error" : undefined}
        help={errors?.thana}
      >
        <Select
          id={`${idPrefix}-thana`}
          className="w-full"
          size="large"
          showSearch
          allowClear
          disabled={disabled || !value.districtId}
          placeholder={value.districtId ? "Select Thana / Upazila" : "Select a district first"}
          optionFilterProp="label"
          filterOption={filterOption}
          notFoundContent="No matching thana / upazila"
          listHeight={256}
          value={value.thanaId || undefined}
          onChange={change("thana")}
          options={thanaOptions}
        />
      </Form.Item>

      {notice ? (
        <p className="sm:col-span-2 -mt-1 mb-3 text-xs text-amber-600" role="status" data-testid={`${idPrefix}-notice`}>
          {notice}
        </p>
      ) : null}
    </div>
  );
}
