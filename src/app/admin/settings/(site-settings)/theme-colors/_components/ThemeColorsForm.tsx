"use client";

import { useEffect } from "react";
import {
  Button,
  Collapse,
  Form,
  Input,
  InputNumber,
  Select,
  Space,
  Switch,
} from "antd";
import {
  STOREFRONT_APPEARANCE_DEFAULTS,
  storefrontAppearanceStyle,
} from "@/config/storefrontAppearance";
import type { CSSProperties } from "react";

interface Props {
  initialValues: Record<string, string | number | boolean>;
  onFinish: (values: Record<string, string | number | boolean>) => void;
  onReset: () => void;
  isSaving?: boolean;
}

type Field = {
  name: string;
  label: string;
  description: string;
  type?: "color" | "number" | "select" | "switch";
  min?: number;
  max?: number;
  options?: string[];
  suffix?: string;
  step?: number;
};
const color = (name: string, label: string, description: string): Field => ({
  name,
  label,
  description,
  type: "color",
});
const number = (
  name: string,
  label: string,
  description: string,
  min: number,
  max: number,
  step = 1,
  suffix = "",
): Field => ({
  name,
  label,
  description,
  type: "number",
  min,
  max,
  step,
  suffix,
});
const select = (
  name: string,
  label: string,
  description: string,
  options: string[],
): Field => ({ name, label, description, type: "select", options });
const fields: { title: string; items: Field[] }[] = [
  {
    title: "1. Brand Colors",
    items: [
      color("primaryColor", "Primary brand", "Primary actions and links"),
      color(
        "secondaryColor",
        "Secondary brand",
        "Secondary brand elements; independent from backgrounds",
      ),
      color("tertiaryColor", "Accent brand", "Accent highlights"),
    ],
  },
  {
    title: "2. Background & Surfaces",
    items: [
      color(
        "backgroundPrimaryColor",
        "Primary background",
        "Main storefront page background",
      ),
      color(
        "backgroundSecondaryColor",
        "Secondary background",
        "Alternate sections and subtle surfaces",
      ),
      color(
        "surfaceMutedColor",
        "Muted surface",
        "Muted cards and supporting UI",
      ),
      color(
        "cardBackground",
        "Product card background",
        "Background of product cards",
      ),
      color("textPrimaryColor", "Primary text", "Headings and primary content"),
      color("textSecondaryColor", "Secondary text", "Supporting content"),
      color("textMutedColor", "Muted text", "Hints and lower emphasis content"),
    ],
  },
  {
    title: "3. Typography",
    items: [
      select(
        "fontFamily",
        "Font family",
        "Uses bundled fonts and retains Bengali glyph support",
        ["geist", "system"],
      ),
      number(
        "headingWeight",
        "Heading weight",
        "Weight for storefront headings",
        400,
        900,
        100,
      ),
      number(
        "bodyWeight",
        "Body weight",
        "Weight for storefront body copy",
        300,
        700,
        100,
      ),
      number(
        "baseFontSize",
        "Base font size",
        "Base storefront font size",
        14,
        20,
        1,
        "px",
      ),
      number(
        "headingScale",
        "Heading scale",
        "Scale factor for heading sizes",
        1,
        1.5,
        0.05,
      ),
      number(
        "bodyLineHeight",
        "Body line height",
        "Line height for body content",
        1.2,
        2,
        0.05,
      ),
    ],
  },
  {
    title: "4. Buttons",
    items: [
      number(
        "buttonRadius",
        "Button radius",
        "Corner radius for buttons",
        0,
        32,
        1,
        "px",
      ),
      select("buttonSize", "Button size", "Standard button padding preset", [
        "compact",
        "comfortable",
        "large",
      ]),
      number(
        "buttonHoverBrightness",
        "Hover brightness",
        "Hover brightness factor",
        0.75,
        1,
        0.05,
      ),
    ],
  },
  {
    title: "5. Product Cards",
    items: [
      {
        name: "cardBorderVisible",
        label: "Card border",
        description: "Show or hide product card borders",
        type: "switch",
      },
      number(
        "cardRadius",
        "Card radius",
        "Product card corner radius",
        0,
        32,
        1,
        "px",
      ),
      select("cardShadow", "Card shadow", "Product card shadow strength", [
        "none",
        "subtle",
        "medium",
        "strong",
      ]),
      select("cardImageRatio", "Image ratio", "Image presentation preset", [
        "square",
        "portrait",
        "landscape",
        "natural",
      ]),
      number(
        "cardContentSpacing",
        "Content spacing",
        "Internal product card spacing",
        4,
        32,
        1,
        "px",
      ),
    ],
  },
  {
    title: "6. Badges",
    items: [
      color("discountColor", "Discount badge", "Discount labels"),
      color("flashSaleColor", "Flash-sale badge", "Flash-sale labels"),
      color("newBadgeColor", "New badge", "New product labels"),
      color("featuredBadgeColor", "Featured badge", "Featured product labels"),
      color("successColor", "Success", "Successful actions and status"),
      color("warningColor", "Warning", "Caution and attention status"),
      color("errorColor", "Error", "Errors and destructive status"),
      color("infoColor", "Information", "Informational notices"),
      number(
        "badgeRadius",
        "Badge radius",
        "Badge corner radius",
        0,
        20,
        1,
        "px",
      ),
      number(
        "badgeFontWeight",
        "Badge font weight",
        "Badge text weight",
        400,
        900,
        100,
      ),
    ],
  },
  {
    title: "7. Forms & Inputs",
    items: [
      color(
        "inputBackground",
        "Input background",
        "Input and select background",
      ),
      color("inputBorder", "Input border", "Input border color"),
      color("inputText", "Input text", "Entered input text"),
      color(
        "inputFocus",
        "Focus border and ring",
        "Keyboard and pointer focus state",
      ),
      color("inputPlaceholder", "Placeholder", "Placeholder text"),
      number(
        "inputRadius",
        "Input radius",
        "Input corner radius",
        0,
        24,
        1,
        "px",
      ),
    ],
  },
  {
    title: "8. Header & Navigation",
    items: [
      color(
        "headerBackground",
        "Header background",
        "Storefront header background",
      ),
      color("headerText", "Header text", "Header foreground and controls"),
      color(
        "navBackground",
        "Navigation background",
        "Desktop navigation background",
      ),
      color("navActive", "Active navigation", "Active desktop navigation item"),
      color(
        "mobileNavBackground",
        "Mobile navigation background",
        "Mobile bottom navigation background",
      ),
      color(
        "mobileNavActive",
        "Mobile active item",
        "Active mobile navigation item",
      ),
    ],
  },
  {
    title: "9. Footer",
    items: [
      color(
        "footerBackground",
        "Footer background",
        "Storefront footer background",
      ),
      color("footerText", "Footer text", "Footer foreground and links"),
    ],
  },
  {
    title: "10. Layout & Spacing",
    items: [
      number(
        "contentMaxWidth",
        "Content max width",
        "Maximum width for storefront content",
        960,
        1920,
        16,
        "px",
      ),
      number(
        "sectionSpacing",
        "Section spacing",
        "Vertical gap between homepage sections",
        16,
        128,
        4,
        "px",
      ),
      number(
        "productGridGap",
        "Product grid gap",
        "Gap between products",
        4,
        48,
        2,
        "px",
      ),
      number(
        "cardGap",
        "Card gap",
        "Gap between general cards",
        4,
        48,
        2,
        "px",
      ),
    ],
  },
  {
    title: "11. Borders, Radius & Shadows",
    items: [
      color(
        "borderColor",
        "Borders and separators",
        "Default border and divider color",
      ),
      select(
        "radiusPreset",
        "Global radius preset",
        "General corner treatment",
        ["sharp", "comfortable", "rounded"],
      ),
      select("surfacePreset", "Surface preset", "General surface treatment", [
        "clean",
        "outlined",
        "soft",
      ]),
      select("shadowPreset", "Shadow preset", "General elevation treatment", [
        "none",
        "subtle",
        "medium",
        "strong",
      ]),
    ],
  },
];

const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const normalizeValues = (value: Record<string, unknown>): Record<string, unknown> => ({
  ...value,
  cardBorderVisible:
    value.cardBorderVisible === false || value.cardBorderVisible === "false"
      ? false
      : true,
});

export default function ThemeColorsForm({
  initialValues,
  onFinish,
  onReset,
  isSaving,
}: Props) {
  const [form] = Form.useForm();
  const watched = Form.useWatch([], form) ?? initialValues;
  const values = normalizeValues(watched as Record<string, unknown>);
  const normalizedInitial = normalizeValues(initialValues);
  const dirty = Object.keys(STOREFRONT_APPEARANCE_DEFAULTS).some(
    (key) => values[key] !== normalizedInitial[key],
  );

  useEffect(() => {
    form.setFieldsValue(normalizeValues(initialValues));
  }, [form, initialValues]);

  const control = (field: Field) => {
    if (field.type === "number")
      return (
        <InputNumber
          min={field.min}
          max={field.max}
          step={field.step}
          className={field.suffix ? "min-w-0 flex-1" : "w-full"}
        />
      );
    if (field.type === "select")
      return (
        <Select
          options={field.options?.map((option) => ({
            value: option,
            label:
              option === "true"
                ? "Visible"
                : option === "false"
                  ? "Hidden"
                  : option,
          }))}
        />
      );
    if (field.type === "switch") return <Switch />;
    return <Input />;
  };

  return (
    <div className="space-y-5">
      <Form
        form={form}
        layout="vertical"
        initialValues={initialValues}
        onFinish={(input) =>
          onFinish(
            normalizeValues(input) as Record<string, string | number | boolean>,
          )
        }
      >
        <div className="admin-card">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="admin-form-title mb-1">Storefront appearance</h2>
              <p className="text-sm text-text-muted">
                Draft values only affect this preview until you save them.
              </p>
            </div>
            <span
              role="status"
              className={`rounded-full px-3 py-1 text-xs font-semibold ${dirty ? "bg-warning/10 text-warning" : "bg-success/10 text-success"}`}
            >
              {dirty ? "Unsaved changes" : "All changes saved"}
            </span>
          </div>
          <Collapse
            defaultActiveKey={["1. Brand Colors", "2. Background & Surfaces"]}
            items={fields.map((section) => ({
              key: section.title,
              label: section.title,
              children: (
                <div className="grid grid-cols-1 gap-x-6 md:grid-cols-2 xl:grid-cols-3">
                  {section.items.map((field) => (
                    <Form.Item
                      key={field.name}
                      label={
                        <span className="font-semibold text-text-secondary">
                          {field.label}
                        </span>
                      }
                      extra={field.description}
                    >
                      {field.type === "color" ? (
                        <div className="flex items-center gap-3">
                          <input
                            aria-label={`${field.label} color picker`}
                            type="color"
                            value={
                              COLOR_PATTERN.test(
                                String(values[field.name] ?? ""),
                              )
                                ? String(values[field.name])
                                : "#ffffff"
                            }
                            onChange={(event) =>
                              form.setFieldValue(field.name, event.target.value)
                            }
                            className="h-10 w-12 cursor-pointer rounded-lg border border-border-subtle bg-white p-1"
                          />
                          <Form.Item
                            name={field.name}
                            noStyle
                            rules={[
                              { required: true },
                              {
                                pattern: COLOR_PATTERN,
                                message:
                                  "Enter a 6 digit HEX value, for example #000000",
                              },
                            ]}
                            normalize={(value: string) =>
                              value?.startsWith("#") ? value : `#${value ?? ""}`
                            }
                          >
                            <Input
                              maxLength={7}
                              className="font-mono uppercase"
                              placeholder="#000000"
                            />
                          </Form.Item>
                        </div>
                      ) : field.type === "number" && field.suffix ? (
                        <Space.Compact className="w-full">
                          <Form.Item name={field.name} noStyle>
                            {control(field)}
                          </Form.Item>
                          <Input
                            readOnly
                            tabIndex={-1}
                            aria-label={`${field.label} unit`}
                            value={field.suffix}
                            className="w-16"
                          />
                        </Space.Compact>
                      ) : (
                        <Form.Item
                          name={field.name}
                          noStyle
                          valuePropName={
                            field.type === "switch" ? "checked" : "value"
                          }
                        >
                          {control(field)}
                        </Form.Item>
                      )}
                    </Form.Item>
                  ))}
                </div>
              ),
            }))}
          />
          <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-border-subtle pt-4">
            <Button onClick={onReset} loading={isSaving}>
              Restore defaults
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={isSaving}
              disabled={!dirty}
              className="bg-primary hover:bg-primary/90"
            >
              Save changes
            </Button>
          </div>
        </div>
      </Form>

      <section
        aria-label="Storefront appearance preview"
        data-storefront-theme
        data-surface-preset={String(values.surfacePreset)}
        data-shadow-preset={String(values.shadowPreset)}
        className="admin-card space-y-4"
        style={{
          ...(storefrontAppearanceStyle(values) as unknown as CSSProperties),
          background: String(values.backgroundPrimaryColor),
          color: String(values.textPrimaryColor),
          maxWidth: `${values.contentMaxWidth}px`,
        }}
      >
        <div>
          <h1 className="mb-2">Storefront preview</h1>
          <h2 className="mb-2">Heading preview</h2>
          <h3 className="mb-2">Section heading</h3>
          <p className="text-text-secondary">
            Unsaved draft values affect this preview only.
          </p>
        </div>
        <header className="storefront-header flex items-center justify-between rounded-lg border px-4 py-3">
          <strong>Store header</strong>
          <span>Search · Account · Cart</span>
        </header>
        <nav
          aria-label="Preview desktop navigation"
          className="storefront-navigation flex gap-4 rounded-lg px-4 py-2"
        >
          <span aria-current="page">Home</span>
          <span>Products</span>
          <span>Categories</span>
        </nav>
        <nav
          aria-label="Preview mobile navigation"
          className="storefront-mobile-nav flex justify-around rounded-lg px-3 py-2"
        >
          <span aria-current="page">Home</span>
          <span>Wishlist</span>
          <span>Cart</span>
          <span>Account</span>
        </nav>
        <div className="storefront-home flex flex-col">
          <div className="rounded-md bg-surface-muted p-3 shadow-sm">
            Section surface and global shadow
          </div>
          <div className="rounded-md bg-surface-muted p-3">
            Section spacing preview
          </div>
        </div>
        <div
          className="flex flex-wrap items-center gap-3 rounded-lg border p-4"
          style={{
            background: String(values.backgroundSecondaryColor),
            borderColor: String(values.borderColor),
            gap: `${values.cardGap}px`,
          }}
        >
          <button
            type="button"
            className="appearance-preview-primary bg-primary px-4 py-2 font-medium text-white"
            style={
              {
                "--preview-hover": String(values.buttonHoverBrightness),
              } as CSSProperties
            }
          >
            Primary action
          </button>
          <button
            type="button"
            className="bg-secondary px-4 py-2 font-medium text-white"
          >
            Secondary action
          </button>
          <span
            className="rounded px-2 py-1 text-xs font-semibold text-white"
            style={{ background: String(values.tertiaryColor) }}
          >
            Accent
          </span>
          {(
            [
              "discountColor",
              "flashSaleColor",
              "newBadgeColor",
              "featuredBadgeColor",
            ] as const
          ).map((key, index) => (
            <span
              key={key}
              className="rounded px-2 py-1 text-xs font-semibold text-white"
              style={{
                background: String(values[key]),
                borderRadius: `${values.badgeRadius}px`,
                fontWeight: Number(values.badgeFontWeight),
              }}
            >
              {(["Discount", "Flash sale", "New", "Featured"] as const)[index]}
            </span>
          ))}
          {(["success", "warning", "error", "info"] as const).map((state) => (
            <span
              key={state}
              className="px-2 py-1 text-xs font-semibold text-white"
              style={{
                background: String(values[`${state}Color`]),
                borderRadius: `${values.badgeRadius}px`,
                fontWeight: Number(values.badgeFontWeight),
              }}
            >
              {state}
            </span>
          ))}
        </div>
        <div className="storefront-product-grid grid grid-cols-2">
          {[1, 2].map((card) => (
            <article
              key={card}
              className="store-card product-card-wrap flex flex-col border"
            >
              <div
                aria-hidden="true"
                className="block aspect-square w-full bg-surface-muted"
              />
              <strong className="mt-2">Product card</strong>
              <span className="text-primary">৳1,250</span>
            </article>
          ))}
        </div>
        <div className="grid grid-cols-2">
          <div className="store-card rounded-lg border bg-background-primary p-3">
            Card gap sample
          </div>
          <div className="rounded-lg border bg-background-secondary p-3">
            Global radius sample
          </div>
        </div>
        <div className="rounded-lg border p-3">
          <label htmlFor="appearance-preview-input" className="mb-2 block">
            Input focus and placeholder preview
          </label>
          <input
            id="appearance-preview-input"
            aria-label="Preview input; focus to see the focus color"
            placeholder="Focus this input to preview input colors"
            className="w-full border px-3 py-2"
          />
        </div>
        <footer className="storefront-footer rounded-lg border-t px-4 py-4">
          Store footer preview · Contact · Policies · Social links
        </footer>
      </section>
    </div>
  );
}
