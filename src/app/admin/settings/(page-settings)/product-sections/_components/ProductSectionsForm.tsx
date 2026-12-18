/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Form,
  Input,
  Button,
  Select,
  Switch,
  InputNumber,
  TreeSelect,
} from "antd";
import { useRouter } from "next/navigation";
import { ProductSectionItem, useProductSections } from "@/hooks/useProductSections";
import { useCategoryAdminTree } from "@/hooks/useCategories";
import { asTree, toTreeSelectData } from "@/lib/categoryTree";

interface Props {
  initialValues?: ProductSectionItem;
  isEditMode?: boolean;
}

// These are the ONLY filter types the storefront homepage actually knows how
// to render (see filterProducts() in app/(pages)/page.tsx) — each maps to a
// real product field/flag, or (for category/subcategory/childCategory) a
// real category relation. This used to be an open "Add New Filter Type"
// text box that let an admin save any arbitrary string; the storefront would
// then silently render that section as empty, since it has no matching case.
// Restricting to a fixed, real list means every section an admin creates
// here is guaranteed to actually display something on the homepage.
const FILTER_TYPE_OPTIONS = [
  { value: "best-selling", label: "Best Selling Products" },
  { value: "featured", label: "Featured Products" },
  { value: "new-collection", label: "New Products" },
  { value: "accessories", label: "Accessories" },
  // ONE category source: pick a category at ANY depth — the section lists the
  // products of that category and of everything below it.
  { value: "category", label: "Category (any level)" },
];

// Sections saved before the unlimited category tree used "subcategory" /
// "childCategory" with a category id; they behave exactly like "category".
const normalizeFilterType = (t?: string) =>
  t === "subcategory" || t === "childCategory" ? "category" : t;

// Filter types that need a specific category/subcategory/childCategory
// picked, in addition to the source itself.
const CATEGORY_PICKER_TYPES = new Set(["category"]);

export default function ProductSectionsForm({
  initialValues,
  isEditMode = false,
}: Props) {
  const [form] = Form.useForm();
  const router = useRouter();
  const { createSection, updateSection } = useProductSections();
  const [submitting, setSubmitting] = useState(false);
  const filterType = Form.useWatch("filterType", form);

  const { data: categoryTreeRes } = useCategoryAdminTree({ enabled: filterType === "category" });
  const categoryTreeData = useMemo(
    () => toTreeSelectData(asTree(categoryTreeRes)),
    [categoryTreeRes],
  );

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue({
        title: initialValues.title,
        filterType: normalizeFilterType(initialValues.filterType),
        categoryId: initialValues.categoryId,
        sortIndex: initialValues.sortIndex,
        status: initialValues.status === "active",
      });
    } else {
      form.setFieldsValue({ status: true, sortIndex: 1 });
    }
  }, [initialValues, form]);

  const handleFinish = (values: any) => {
    if (submitting) return;
    setSubmitting(true);
    const payload = {
      title: values.title,
      filterType: values.filterType,
      // Only meaningful for the three category-based sources — omitted
      // otherwise so a section that used to target e.g. "featured" doesn't
      // carry a stale categoryId around if the admin switches its type.
      categoryId: CATEGORY_PICKER_TYPES.has(values.filterType)
        ? values.categoryId
        : undefined,
      sortIndex: values.sortIndex,
      status: (values.status ? "active" : "inactive") as "active" | "inactive",
    };

    if (isEditMode && initialValues) {
      updateSection(initialValues.id, payload);
    } else {
      createSection(payload);
    }

    router.push("/admin/settings/product-sections");
  };

  const categoryFieldLabel = "Category";

  return (
    <div className="admin-card mx-auto">

      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        className="space-y-4"
      >
        <Form.Item
          label="Section Title"
          name="title"
          rules={[{ required: true, message: "Please enter a section title!" }]}
        >
          <Input placeholder="e.g. Best Selling" className="py-2 rounded-lg" />
        </Form.Item>

        <Form.Item
          name="filterType"
          label="Filter Type / Product Source"
          rules={[{ required: true, message: "Please select a filter type!" }]}
          tooltip="Which real group of products this section pulls from on the homepage."
        >
          <Select
            placeholder="Select filter type"
            className="h-10"
            options={FILTER_TYPE_OPTIONS}
            onChange={() => form.setFieldValue("categoryId", undefined)}
          />
        </Form.Item>

        {CATEGORY_PICKER_TYPES.has(filterType) && (
          <Form.Item
            name="categoryId"
            label={categoryFieldLabel}
            rules={[{ required: true, message: `Please select a ${categoryFieldLabel.toLowerCase()}!` }]}
          >
            <TreeSelect
              placeholder="Select a category (any level)"
              className="h-10"
              showSearch
              treeNodeFilterProp="title"
              treeData={categoryTreeData}
            />
          </Form.Item>
        )}

        <Form.Item
          label="Sort Index (Display Position)"
          name="sortIndex"
          rules={[{ required: true, message: "Please enter a sort index!" }]}
          tooltip="Determines the order of sections on the website (e.g. 1, 2, 3...)"
        >
          <InputNumber min={1} className="w-full py-1 rounded-lg" />
        </Form.Item>

        <Form.Item
          label="Status (Show / Hide on Website)"
          name="status"
          valuePropName="checked"
        >
          <Switch />
        </Form.Item>

        <div className="flex justify-end gap-3 pt-4 border-t border-border-subtle">
          <Button onClick={() => router.back()}>Cancel</Button>
          <Button
            type="primary"
            htmlType="submit"
            loading={submitting}
            className="bg-primary hover:bg-primary/90"
          >
            {isEditMode ? "Update Section" : "Save Section"}
          </Button>
        </div>
      </Form>
    </div>
  );
}
