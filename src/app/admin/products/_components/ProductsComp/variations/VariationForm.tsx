/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import { useForm, Controller, useWatch } from "react-hook-form";
import { Alert, Input, InputNumber, Select, Button } from "antd";
import { ProductVariation } from "../types";
import WholePriceInput from "@/components/admin/WholePriceInput";
import { calcSalePrice as calcWholeSalePrice, variationPriceIssues } from "@/lib/wholePrice";
import { checkFinalPrice, storedFinalPriceIsOverride } from "@/lib/priceCalc";
import {
  AttributeDef,
  VariationValue,
  combinationKeyOf,
} from "@/lib/attributeEngine";
import AttributeValueInput from "../attributes/AttributeValueInput";
import ImageFileField from "@/components/ui/image-uploader/ImageFileField";

interface VariationFormProps {
  initialValues?: ProductVariation;
  /** the product's variation attributes (renders one value input per attribute) */
  variationDefs: AttributeDef[];
  /** combinationKeys of the OTHER variations, to reject duplicates */
  otherKeys: string[];
  isEditing: boolean;
  onSubmit: (values: ProductVariation) => void;
  onCancel: () => void;
}

export default function VariationForm({
  initialValues,
  variationDefs,
  otherKeys,
  isEditing,
  onSubmit,
  onCancel,
}: VariationFormProps) {
  // Attribute values are edited as plain state; the rest of the variation
  // (SKU, price, stock ...) uses the form below.
  const [values, setValues] = useState<VariationValue[]>(
    (initialValues?.attributeValues as VariationValue[] | undefined) ?? [],
  );
  const [attrError, setAttrError] = useState<string | null>(null);

  const setValueFor = (attributeId: string, patch: Partial<VariationValue>) => {
    setAttrError(null);
    setValues((cur) => {
      const rest = cur.filter((v) => v.attributeId !== attributeId);
      const prev = cur.find((v) => v.attributeId === attributeId);
      return [...rest, { ...prev, ...patch, attributeId }];
    });
  };

  const { control, handleSubmit, setValue } = useForm<ProductVariation>({
    defaultValues: initialValues || {
      sku: "",
      price: 0,
      purchasePrice: undefined,
      stock: 0,
      discountType: "NONE",
      discountValue: 0,
      salePrice: 0,
    },
  });

  const price = useWatch({ control, name: "price" }) || 0;
  const discountType = useWatch({ control, name: "discountType" }) || "NONE";
  const discountValue = useWatch({ control, name: "discountValue" }) || 0;

  // MINI PHASE 00B: the automatic final price = price - Math.round(discount amount); the percentage keeps its decimals.
  const calculatedSalePrice = calcWholeSalePrice({ price, discountType, discountValue });
  const [priceError, setPriceError] = useState<string | null>(null);
  // Manual final price: null = follow the calculation. A saved sale price that differs from the calculation was set by hand.
  const [manualFinal, setManualFinal] = useState<number | null>(
    initialValues && storedFinalPriceIsOverride({ ...initialValues, discountType: initialValues.discountType ?? "NONE" })
      ? Number(initialValues.salePrice)
      : null,
  );
  const finalSalePrice = manualFinal ?? calculatedSalePrice;

  const handleFormSubmit = (data: ProductVariation) => {
    if (manualFinal !== null) {
      const f = checkFinalPrice(manualFinal);
      if (!f.ok) {
        setPriceError(`Final price ${f.reason}`);
        return;
      }
    }
    const priceIssues = variationPriceIssues({ ...data, salePrice: finalSalePrice }, "This variation");
    if (priceIssues.length) {
      setPriceError(priceIssues.join(". "));
      return;
    }
    setPriceError(null);
    if (variationDefs.length > 0) {
      const key = combinationKeyOf(variationDefs, values);
      if (!key) {
        setAttrError("Choose a complete value for every variation attribute.");
        return;
      }
      if (otherKeys.includes(key)) {
        setAttrError("Another variation already has this exact combination.");
        return;
      }
    }
    onSubmit({
      ...data,
      attributeValues: variationDefs.map((def) => {
        const v = values.find((x) => x.attributeId === def.id);
        return { attributeId: def.id, optionId: v?.optionId, value: v?.value };
      }) as ProductVariation["attributeValues"],
      salePrice: finalSalePrice,
      finalPriceOverride: manualFinal !== null && manualFinal !== calculatedSalePrice ? manualFinal : null,
    });
  };

  return (
    <div className="space-y-4">
      {variationDefs.length > 0 && (
        <div className="rounded-lg border border-secondary/20 bg-secondary/5 p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-secondary/70">
            Combination
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {variationDefs.map((def) => {
              const v = values.find((x) => x.attributeId === def.id);
              return (
                <div key={def.id}>
                  <label className="mb-1 block text-xs font-medium text-text-secondary/80">
                    {def.name} *
                  </label>
                  <AttributeValueInput
                    def={def}
                    size="large"
                    value={v?.value}
                    optionIds={v?.optionId ? [v.optionId] : []}
                    onValue={(val) => setValueFor(def.id, { value: val })}
                    onOptionIds={(ids) => setValueFor(def.id, { optionId: ids[0] })}
                  />
                </div>
              );
            })}
          </div>
          {attrError && <Alert className="mt-3" type="error" showIcon title={attrError} />}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {/* SKU */}
        <div>
          <label className="block text-xs font-medium text-text-secondary/80 mb-1">
            SKU
          </label>
          <Controller
            name="sku"
            control={control}
            render={({ field }) => (
              <Input
                {...field}
                placeholder="SKU (e.g. TS-RED-L)"
                size="large"
              />
            )}
          />
        </div>

        {/* Weight */}
        <div>
          <label className="block text-xs font-medium text-text-secondary/80 mb-1">
            Weight (kg/g)
          </label>
          <Controller
            name="weight"
            control={control}
            render={({ field }) => (
              <InputNumber
                {...field}
                placeholder="Weight"
                className="w-full"
                size="large"
                min={0}
              />
            )}
          />
        </div>

        {/* Stock */}
        <div>
          <label className="block text-xs font-medium text-text-secondary/80 mb-1">
            Stock *
          </label>
          <Controller
            name="stock"
            control={control}
            rules={{ required: true, min: 0 }}
            render={({ field }) => (
              <InputNumber
                {...field}
                placeholder="Stock"
                className="w-full"
                size="large"
                min={0}
              />
            )}
          />
        </div>

        {/* Sell Price — this is `price` on ProductVariation, what the
            customer pays. Kept the same field name (not renamed in the DB)
            per the "don't rename existing fields" instruction, just
            relabeled here since "Price" was ambiguous next to the new
            Purchase Price field below. */}
        <div>
          <label className="block text-xs font-medium text-text-secondary/80 mb-1">
            Sell Price *
          </label>
          <Controller
            name="price"
            control={control}
            rules={{ required: true, min: 0 }}
            render={({ field }) => (
              <WholePriceInput
                {...field}
                placeholder="Sell Price"
                className="w-full"
                size="large"
                min={0}
              />
            )}
          />
        </div>

        {/* Purchase Price — ProductVariation.purchasePrice, the store's own
            cost. Optional: a brand-new variant may not have a recorded
            purchase yet, and creating a real Purchase (Inventory → 
            Purchases) also sets/updates this to the latest cost paid. */}
        <div>
          <label className="block text-xs font-medium text-text-secondary/80 mb-1">
            Purchase Price
          </label>
          <Controller
            name="purchasePrice"
            control={control}
            render={({ field }) => (
              <WholePriceInput
                {...field}
                placeholder="Cost price (optional)"
                className="w-full"
                size="large"
                min={0}
              />
            )}
          />
        </div>

        {/* Discount Type */}
        <div>
          <label className="block text-xs font-medium text-text-secondary/80 mb-1">
            Discount Type
          </label>
          <Controller
            name="discountType"
            control={control}
            render={({ field }) => (
              <Select
                {...field}
                className="w-full"
                size="large"
                options={[
                  { label: "None", value: "NONE" },
                  { label: "Flat (৳)", value: "FLAT" },
                  { label: "Percentage (%)", value: "PERCENTAGE" },
                ]}
              />
            )}
          />
        </div>

        {/* Discount Value */}
        {discountType !== "NONE" && (
          <div>
            <label className="block text-xs font-medium text-text-secondary/80 mb-1">
              Discount Value
            </label>
            <Controller
              name="discountValue"
              control={control}
              render={({ field }) => (
                <InputNumber
                  {...field}
                  placeholder={discountType === "PERCENTAGE" ? "Discount %" : "Discount Amount"}
                  className="w-full"
                  size="large"
                  min={0}
                  // a percentage keeps its decimals (2.88 stays 2.88); 2 decimals max, up to 100
                  {...(discountType === "PERCENTAGE" ? { max: 100, step: 0.01, precision: 2 } : {})}
                />
              )}
            />
          </div>
        )}

        {priceError && (
          <div className="md:col-span-2">
            <Alert type="error" showIcon title={priceError} />
          </div>
        )}

        {/* Sale Price Display */}
        <div>
          <label className="block text-xs font-medium text-text-secondary/80 mb-1">
            Final Sale Price
          </label>
          <InputNumber
            value={finalSalePrice}
            onChange={(v) => {
              setPriceError(null);
              setManualFinal(v === null || v === undefined ? null : Number(v));
            }}
            // whole numbers only: a fraction is rejected (the server re-validates), never rounded
            onKeyDown={(e) => {
              if ([".", ",", "e", "E", "-", "+"].includes(e.key)) e.preventDefault();
            }}
            min={0}
            step={1}
            precision={0}
            prefix="৳"
            size="large"
            className="w-full font-medium text-tertiary"
          />
          {manualFinal !== null && manualFinal !== calculatedSalePrice ? (
            <p className="mt-1 text-xs text-text-secondary/70">
              Manual final price. Calculated: ৳ {calculatedSalePrice} (price ৳ {Number(price) || 0}, discount{" "}
              {discountType === "PERCENTAGE" ? `${Number(discountValue) || 0}%` : `৳ ${Number(discountValue) || 0}`}).{" "}
              <button type="button" className="underline" onClick={() => setManualFinal(null)}>
                Reset to calculated
              </button>
            </p>
          ) : null}
        </div>

        {/* Variant Image */}
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-text-secondary/80 mb-1">
            Variant Image
          </label>
          <Controller
            name="image"
            control={control}
            render={({ field }) => {
              // Saved images are URL strings; new ones are { originFileObj }.
              // The shared uploader accepts both and emits null when removed.
              return (
                <ImageFileField
                  spec="variantImage"
                  label="Variant image"
                  value={field.value}
                  onChange={(v) =>
                    setValue("image", v ?? undefined, { shouldDirty: true })
                  }
                />
              );
            }}
          />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="primary" onClick={handleSubmit(handleFormSubmit)}>
          {isEditing ? "Update Variation" : "Add Variation"}
        </Button>
      </div>
    </div>
  );
}
