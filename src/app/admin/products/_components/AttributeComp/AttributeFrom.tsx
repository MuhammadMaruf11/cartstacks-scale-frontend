/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Collapse,
  Form,
  Input,
  InputNumber,
  Select,
  Switch,
} from "antd";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import {
  useAttribute,
  useAttributeCategories,
  useCreateAttribute,
  useUpdateAttribute,
} from "@/hooks/useAttributes";
import {
  AttributeDef,
  AttributeInputType,
  AttributeUsage,
  INPUT_TYPES,
  INPUT_TYPE_BY_KEY,
  isOptionType,
  isVariationCapable,
  slugify,
} from "@/lib/attributeEngine";
import AttributeTypeConfig, { pickConfig } from "./AttributeTypeConfig";
import OptionsEditor, {
  OptionRow,
  validateOptions,
  newOptionKey,
} from "./OptionsEditor";

const USAGE_CARDS: { value: AttributeUsage; title: string; text: string }[] = [
  {
    value: "SPECIFICATION",
    title: "Specification",
    text: "Product information shown on the product (e.g. Material, Warranty note). Does not create variations.",
  },
  {
    value: "VARIATION",
    title: "Variation",
    text: "Used to create variations the customer chooses between (e.g. Size, Color, Storage). Each variation has its own SKU, price and stock.",
  },
];

const toRows = (attr: AttributeDef): OptionRow[] =>
  (attr.options ?? []).map((o) => ({
    key: o.id,
    id: o.id,
    value: o.value,
    label: o.label,
    colorHex: o.colorHex,
    imageUrl: o.imageUrl,
    isActive: o.isActive,
  }));

const AttributeForm = ({ id }: { id?: string }) => {
  const [form] = Form.useForm();
  const router = useRouter();

  const { data: attributeRes, isLoading } = useAttribute(id ?? "", {
    enabled: !!id,
  });
  const { data: groupsRes } = useAttributeCategories({ limit: 200 });
  const { mutate: createAttribute, isPending: isCreating } =
    useCreateAttribute();
  const { mutate: updateAttribute, isPending: isUpdating } =
    useUpdateAttribute();

  const groups: any[] = groupsRes?.data?.data ?? groupsRes?.data ?? [];
  const attribute: AttributeDef | undefined =
    attributeRes?.data ?? attributeRes;
  const usedBy = attribute?._count?.productLinks ?? 0;
  const locked = !!id && usedBy > 0;

  const [inputType, setInputType] = useState<AttributeInputType>("SELECT");
  // A new attribute starts with NO type chosen: the form only shows name +
  // the input-type dropdown until one is picked, then reveals just the
  // settings that type needs.
  const [typeChosen, setTypeChosen] = useState(false);
  const [showTypeError, setShowTypeError] = useState(false);
  const [usage, setUsage] = useState<AttributeUsage>("SPECIFICATION");
  const [options, setOptions] = useState<OptionRow[]>([]);
  const [showOptionErrors, setShowOptionErrors] = useState(false);

  useEffect(() => {
    if (!attribute || !id) return;
    setInputType(attribute.inputType);
    setTypeChosen(true);
    setUsage(attribute.usage);
    setOptions(toRows(attribute));
    form.setFieldsValue({
      name: attribute.name,
      code: attribute.code,
      attributeCategoryId: attribute.attributeCategoryId ?? undefined,
      isRequired: attribute.isRequired,
      placeholder: attribute.placeholder ?? undefined,
      helpText: attribute.helpText ?? undefined,
      defaultValue: attribute.defaultValue ?? undefined,
      config: attribute.config ?? {},
      isActive: attribute.isActive,
      sortOrder: attribute.sortOrder,
    });
  }, [attribute, id, form]);

  const meta = INPUT_TYPE_BY_KEY[inputType];
  const optionBased = isOptionType(inputType);

  const handleTypeChange = (next: AttributeInputType) => {
    if (typeChosen && next === inputType) return;
    setTypeChosen(true);
    setShowTypeError(false);
    setInputType(next);
    // A multi-value / structured type cannot be a variation attribute.
    if (!isVariationCapable(next)) setUsage("SPECIFICATION");
    // Settings and default belong to the previous type — reset them.
    form.setFieldsValue({ config: {}, defaultValue: undefined });
    if (isOptionType(next) && options.length === 0) {
      setOptions([
        {
          key: newOptionKey(),
          label: "",
          colorHex: next === "COLOR" ? "#000000" : null,
          imageUrl: null,
          isActive: true,
        },
      ]);
    }
    if (!isOptionType(next)) setOptions([]);
    if (next === "COLOR") {
      setOptions((rows) =>
        rows.map((r) => ({ ...r, colorHex: r.colorHex ?? "#000000" })),
      );
    }
  };

  const optionValue = (r: OptionRow) => r.value ?? slugify(r.label);
  const defaultChoices = useMemo(
    () =>
      options
        .filter((r) => r.label.trim())
        .map((r) => ({ label: r.label, value: optionValue(r) })),
    [options],
  );

  const renderDefaultInput = () => {
    if (optionBased) {
      return (
        <Select
          mode={inputType === "MULTI_SELECT" ? "multiple" : undefined}
          allowClear
          placeholder="No default"
          options={defaultChoices}
        />
      );
    }
    switch (inputType) {
      case "SHORT_TEXT":
        return <Input />;
      case "LONG_TEXT":
        return <Input.TextArea rows={2} />;
      case "NUMBER":
      case "DECIMAL":
        return <InputNumber className="w-full" />;
      case "DATE":
        return <Input type="date" />;
      case "CHECKBOX":
        return <Switch />;
      default:
        return null; // measurement / range / file: no default
    }
  };
  const hasDefault =
    optionBased ||
    [
      "SHORT_TEXT",
      "LONG_TEXT",
      "NUMBER",
      "DECIMAL",
      "DATE",
      "CHECKBOX",
    ].includes(inputType);

  const onFinish = (submitted: any) => {
    // Include fields of the (collapsed) Advanced panel too.
    const values = { ...form.getFieldsValue(true), ...submitted };
    if (!typeChosen) {
      setShowTypeError(true);
      toast.error("Choose an input type first.");
      return;
    }
    if (optionBased) {
      if (options.length === 0) {
        setShowOptionErrors(true);
        toast.error("Add at least one option.");
        return;
      }
      const errs = validateOptions(inputType, options);
      if (Object.keys(errs).length > 0) {
        setShowOptionErrors(true);
        toast.error("Fix the highlighted options first.");
        return;
      }
    }

    const payload: Record<string, unknown> = {
      name: values.name?.trim(),
      attributeCategoryId: values.attributeCategoryId || undefined,
      inputType,
      usage,
      isRequired: inputType === "CHECKBOX" ? false : !!values.isRequired,
      placeholder: values.placeholder || undefined,
      helpText: values.helpText || undefined,
      config: pickConfig(inputType, values.config),
      isActive: values.isActive ?? true,
      sortOrder: values.sortOrder ?? 0,
    };
    if (id) {
      // allow clearing optional text / group on edit
      payload.placeholder = values.placeholder ?? "";
      payload.helpText = values.helpText ?? "";
      payload.attributeCategoryId = values.attributeCategoryId ?? "";
    } else if (values.code?.trim()) {
      payload.code = values.code.trim();
    }
    if (
      hasDefault &&
      values.defaultValue !== undefined &&
      values.defaultValue !== null &&
      values.defaultValue !== ""
    ) {
      payload.defaultValue = values.defaultValue;
    } else if (id) {
      payload.defaultValue = null;
    }
    if (optionBased) {
      payload.options = options.map((r) => ({
        ...(r.id ? { id: r.id } : {}),
        label: r.label.trim(),
        colorHex:
          inputType === "COLOR" || inputType === "SWATCH"
            ? r.colorHex || undefined
            : undefined,
        imageUrl: inputType === "SWATCH" ? r.imageUrl || undefined : undefined,
        isActive: r.isActive,
      }));
    }

    const done = { onSuccess: () => router.push("/admin/products/attributes") };
    if (id) updateAttribute({ id, data: payload }, done);
    else createAttribute(payload, done);
  };

  const sectionTitle = "mb-3 text-sm font-semibold text-text-secondary";
  const card = "rounded-xl border border-border-subtle bg-white p-5";

  // Readable, grouped input-type options for the dropdown.
  const typeOptions = (["Text", "Numbers", "Choice", "Other"] as const).map(
    (group) => ({
      label: group,
      options: INPUT_TYPES.filter((t) => t.group === group).map((t) => ({
        value: t.type,
        label: t.label,
        description: t.description,
      })),
    }),
  );

  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={onFinish}
      initialValues={{
        isActive: true,
        isRequired: false,
        sortOrder: 0,
        config: {},
      }}
      className="space-y-5"
      scrollToFirstError
    >
      {locked && (
        <Alert
          type="info"
          showIcon
          title={`Used by ${usedBy} product(s)`}
          description="Input type and usage are locked so existing products stay valid. You can still edit labels, options (add / rename / deactivate), settings and status."
        />
      )}

      {/* 1. What is it? — name, input type, group */}
      <section className={card}>
        <h3 className={sectionTitle}>Attribute details</h3>
        <div className="grid grid-cols-1 gap-x-4 md:grid-cols-3">
          <Form.Item
            name="name"
            label="Attribute name"
            rules={[
              { required: true, whitespace: true, message: "Enter a name" },
            ]}
          >
            <Input placeholder="e.g. Storage" maxLength={120} />
          </Form.Item>

          <Form.Item
            label="Input type"
            required
            validateStatus={showTypeError && !typeChosen ? "error" : undefined}
            help={
              showTypeError && !typeChosen
                ? "Choose an input type"
                : typeChosen
                  ? `${meta.description} — e.g. ${meta.example}`
                  : "How admins will enter this value on a product"
            }
          >
            <Select
              size="large"
              showSearch
              optionFilterProp="label"
              placeholder="Select an input type"
              value={typeChosen ? inputType : undefined}
              onChange={(v) => handleTypeChange(v as AttributeInputType)}
              disabled={locked}
              options={typeOptions as any}
              optionRender={(option: any) => (
                <div className="flex flex-col py-0.5">
                  <span className="font-medium">{option.data.label}</span>
                  <span className="text-xs text-text-secondary/70">
                    {option.data.description}
                  </span>
                </div>
              )}
            />
          </Form.Item>

          <Form.Item name="attributeCategoryId" label="Group">
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Choose a group (optional)"
              options={groups.map((g) => ({
                value: g.id,
                label: g.isActive === false ? `${g.name} (inactive)` : g.name,
              }))}
            />
          </Form.Item>
        </div>
      </section>

      {!typeChosen && (
        <div className="rounded-xl border border-dashed border-border-subtle bg-surface-bg p-6 text-center text-sm text-text-secondary/70">
          Pick an input type above — only the settings that type needs will
          appear here.
        </div>
      )}

      {typeChosen && (
        <>
          {/* 2. Setup — only what this type needs */}
          <section className={card}>
            <h3 className={sectionTitle}>{meta.label} setup</h3>

            <div className="mb-4">
              <p className="mb-2 text-sm font-medium text-text-secondary">
                How is it used?
              </p>
              <div
                className="grid grid-cols-1 gap-3 md:grid-cols-2"
                role="radiogroup"
                aria-label="Attribute usage"
              >
                {USAGE_CARDS.map((u) => {
                  const disabledByType =
                    u.value === "VARIATION" && !isVariationCapable(inputType);
                  const disabled = locked || disabledByType;
                  const selected = usage === u.value;
                  return (
                    <button
                      key={u.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={disabled}
                      onClick={() => setUsage(u.value)}
                      className={`rounded-lg border p-3 text-left transition ${
                        selected
                          ? "border-primary bg-primary/5 ring-1 ring-primary"
                          : "border-border-subtle hover:bg-surface-bg"
                      } ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
                    >
                      <span className="block text-sm font-semibold text-text-secondary">
                        {u.title}
                      </span>
                      <span className="mt-0.5 block text-xs text-text-secondary/70">
                        {disabledByType
                          ? `${meta.label} can't create variations (a variation holds exactly one value).`
                          : u.text}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <AttributeTypeConfig inputType={inputType} part="essential" />

            {optionBased && (
              <div className="mt-2">
                <p className="mb-2 text-sm font-medium text-text-secondary">
                  Options
                </p>
                <OptionsEditor
                  inputType={inputType}
                  value={options}
                  onChange={setOptions}
                />
                {showOptionErrors && options.length === 0 && (
                  <p className="mt-1 text-xs text-badge-discount">
                    Add at least one option.
                  </p>
                )}
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-x-10">
              {inputType !== "CHECKBOX" && usage === "SPECIFICATION" && (
                <Form.Item
                  name="isRequired"
                  label="Required on products"
                  valuePropName="checked"
                  tooltip="When on, a product using this attribute must provide a value."
                >
                  <Switch />
                </Form.Item>
              )}
              <Form.Item
                name="isActive"
                label="Active"
                valuePropName="checked"
                tooltip="Inactive attributes can't be added to new products. Products that already use it keep working."
              >
                <Switch />
              </Form.Item>
            </div>
          </section>

          {/* 3. Advanced — hidden by default. forceRender keeps every field
              mounted (and therefore submitted) while the panel is collapsed,
              so existing values are never dropped on save. */}
          <Collapse
            ghost={false}
            className="bg-white"
            items={[
              {
                key: "advanced",
                forceRender: true,
                label: (
                  <span className="text-sm font-semibold text-text-secondary">
                    Advanced settings{" "}
                    <span className="font-normal text-text-muted">
                      (validation, help text, default, code, sort order)
                    </span>
                  </span>
                ),
                children: (
                  <div className="space-y-2">
                    <AttributeTypeConfig inputType={inputType} part="advanced" />

                    <div className="grid grid-cols-1 gap-x-4 md:grid-cols-3">
                      {!optionBased &&
                        inputType !== "CHECKBOX" &&
                        inputType !== "FILE" && (
                          <Form.Item name="placeholder" label="Placeholder">
                            <Input maxLength={200} />
                          </Form.Item>
                        )}
                      <Form.Item
                        name="helpText"
                        label="Help text"
                        className="md:col-span-2"
                      >
                        <Input
                          maxLength={500}
                          placeholder="Shown under the field on the product form"
                        />
                      </Form.Item>
                      {hasDefault && usage === "SPECIFICATION" && (
                        <Form.Item
                          name="defaultValue"
                          label="Default value"
                          valuePropName={
                            inputType === "CHECKBOX" ? "checked" : "value"
                          }
                        >
                          {renderDefaultInput() as any}
                        </Form.Item>
                      )}
                      <Form.Item name="sortOrder" label="Sort order">
                        <InputNumber className="w-full" precision={0} />
                      </Form.Item>
                      <Form.Item
                        name="code"
                        label="Code"
                        tooltip="Stable machine key. Leave blank to generate from the name. Cannot change after creation."
                        rules={[
                          {
                            pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
                            message: "Lowercase letters, numbers, hyphens",
                          },
                        ]}
                      >
                        <Input
                          placeholder="auto-generated"
                          disabled={!!id}
                          maxLength={80}
                        />
                      </Form.Item>
                    </div>
                  </div>
                ),
              },
            ]}
          />
        </>
      )}

      <div className="flex gap-3">
        <Button
          type="primary"
          htmlType="submit"
          loading={isCreating || isUpdating || (!!id && isLoading)}
        >
          {id ? "Update attribute" : "Create attribute"}
        </Button>
        <Button onClick={() => router.back()}>Cancel</Button>
      </div>
    </Form>
  );
};

export default AttributeForm;
