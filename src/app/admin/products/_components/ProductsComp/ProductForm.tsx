"use client";

import { Tabs, Button, Space, Badge } from "antd";
import { useFormContext, useWatch } from "react-hook-form";
import { ProductFormValues } from "./types";
import GeneralInformationTab from "./tabs/GeneralInformationTab";
import AttributesTab from "./tabs/AttributesTab";
import VariationsTab from "./tabs/VariationsTab";
import FilesMediaTab from "./tabs/FilesMediaTab";
import SeoSetupTab from "./tabs/SeoSetupTab";
import QuestionsManager from "@/components/admin/QuestionsManager";

interface ProductFormProps {
  submitting: boolean;
  isEdit?: boolean;
  /** id of the product being edited (the FAQ tab needs a saved product) */
  productId?: string;
  activeTab: string;
  onTabChange: (key: string) => void;
}

export default function ProductForm({
  submitting,
  isEdit = false,
  productId,
  activeTab,
  onTabChange,
}: ProductFormProps) {
  const { control } = useFormContext<ProductFormValues>();
  const attributes = useWatch({ control, name: "attributes" }) ?? [];
  const variations = useWatch({ control, name: "variations" }) ?? [];

  const items = [
    {
      key: "1",
      label: "General Information",
      children: <GeneralInformationTab />,
    },
    {
      key: "2",
      label: (
        <span>
          Attributes <Badge count={attributes.length} color="blue" showZero={false} />
        </span>
      ),
      children: <AttributesTab />,
    },
    {
      key: "3",
      label: (
        <span>
          Variations <Badge count={variations.length} color="purple" showZero={false} />
        </span>
      ),
      children: <VariationsTab />,
    },
    {
      key: "4",
      label: "Files & Media",
      children: <FilesMediaTab />,
    },
    {
      key: "5",
      label: "SEO Setup",
      children: <SeoSetupTab />,
    },
    {
      key: "6",
      label: "FAQ",
      children: productId ? (
        <div className="space-y-2">
          <p className="text-sm text-text-secondary">
            Customer questions about this product, plus FAQs you add yourself. Answers are saved
            immediately (independent of the Save Product button); only approved, answered questions
            show on the product page.
          </p>
          <QuestionsManager target={{ productId }} />
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-text-secondary">
          Save the product first, then manage its FAQ and customer questions here.
        </p>
      ),
    },
  ];

  return (
    <div className="space-y-5">
    <div className="admin-page-header">
      <div className="min-w-0 flex-1">
        <h1 className="admin-page-title">
          {isEdit ? "Edit Product" : "Create New Product"}
        </h1>
        <p className="admin-page-desc">
          Workflow: General → Attributes (choose &amp; fill) → Variations (generate
          &amp; review) → Files → Save.
        </p>
      </div>
    </div>
    <div className="admin-card">
      <Tabs activeKey={activeTab} onChange={onTabChange} items={items} />

      <div className="flex justify-end items-center mt-8 pt-4 border-t border-border-subtle">
        <Space>
          <Button
            variant="solid"
            color="default"
            onClick={() => window.history.back()}
          >
            Cancel
          </Button>
          <Button
            variant="solid"
            color="primary"
            htmlType="submit"
            loading={submitting}
          >
            {isEdit ? "Update Product" : "Create Product"}
          </Button>
        </Space>
      </div>
    </div>
    </div>
  );
}
