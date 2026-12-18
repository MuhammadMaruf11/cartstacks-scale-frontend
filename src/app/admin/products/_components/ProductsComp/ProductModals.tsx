/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Modal, Form, Input, Switch, TreeSelect } from "antd";
import { useMemo, useRef } from "react";
import { useCategoryAdminTree, useCreateCategory } from "@/hooks/useCategories";
import { asTree, toTreeSelectData } from "@/lib/categoryTree";
import { useCreateSizeChart } from "@/hooks/useSizeChart";
import { useCreateBrand } from "@/hooks/useBrands";
import { useCreateStore } from "@/hooks/useStores";
import ImageFileField from "@/components/ui/image-uploader/ImageFileField";

interface CategoryModalProps {
  visible: boolean;
  title: string;
  /** optional parent to preselect (any depth); leave empty for a root category */
  defaultParentId?: string;
  onCancel: () => void;
  onSuccess: (newItem: { id: string; name: string }) => void;
}

interface SizeChartModalProps {
  visible: boolean;
  onCancel: () => void;
  onSuccess: (newItem: { id: string; name: string }) => void;
}

// UNLIMITED CATEGORY TREE (Prompt 3.3): ONE quick-add modal for a category at
// any depth — the old category / sub category / child category variants (each
// with its own fixed parent level) are gone. Pick any existing category as the
// parent, or none for a root category.
export const CategoryEntityModal = ({
  visible,
  title,
  defaultParentId,
  onCancel,
  onSuccess,
}: CategoryModalProps) => {
  const [form] = Form.useForm();
  const createCategoryMutation = useCreateCategory();

  const { data: treeRes } = useCategoryAdminTree({ enabled: visible });
  const parentTreeData = useMemo(() => toTreeSelectData(asTree(treeRes)), [treeRes]);

  // Auto-generate slug from name
  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const slug = value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "");
    form.setFieldsValue({ slug });
  };

  const handleSave = () => {
    form.validateFields().then((values) => {
      const payload = {
        name: values.name,
        slug: values.slug,
        sortOrder: Number(values.sortOrder ?? 0),
        isActive: values.isActive ?? true,
        ...(values.parentId && { parentId: values.parentId }),
      };

      createCategoryMutation.mutate(payload as any, {
        onSuccess: (response: any) => {
          const createdItem = response?.data || response;
          onSuccess({
            id: createdItem?.id || `new_${Date.now()}`,
            name: values.name,
          });
          form.resetFields();
          onCancel();
        },
      });
    });
  };

  return (
    <Modal
      title={<span className="font-bold text-text-secondary">{title}</span>}
      open={visible}
      onCancel={() => {
        form.resetFields();
        onCancel();
      }}
      onOk={handleSave}
      confirmLoading={createCategoryMutation.isPending}
      okText="Save & Select"
      okButtonProps={{ className: "bg-primary hover:bg-primary/90" }}
      width={700}
      destroyOnHidden
      afterOpenChange={(open) => {
        if (open) form.setFieldsValue({ parentId: defaultParentId });
      }}
    >
      {/* React events bubble through portals: keep Enter from submitting the product form. */}
      <div onSubmit={(e) => e.stopPropagation()}>
        <Form
          form={form}
          layout="vertical"
          className="mt-4"
          initialValues={{ sortOrder: 0, isActive: true, parentId: defaultParentId }}
        >
          <div className="grid grid-cols-2 gap-4">
            <Form.Item
              name="name"
              label="Category Name"
              rules={[{ required: true, message: "Please enter name" }]}
            >
              <Input
                placeholder="e.g. Samsung"
                className="rounded-lg py-2"
                onChange={handleNameChange}
              />
            </Form.Item>

            <Form.Item
              name="slug"
              label="Slug"
              rules={[{ required: true, message: "Please enter slug" }]}
            >
              <Input placeholder="e.g. samsung" className="rounded-lg py-2" />
            </Form.Item>
          </div>

          <Form.Item
            name="parentId"
            label="Parent Category"
            extra="Any existing category, at any level. Leave empty for a root category."
          >
            <TreeSelect
              allowClear
              showSearch
              treeNodeFilterProp="title"
              placeholder="No Parent (root category)"
              treeData={parentTreeData}
            />
          </Form.Item>

          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="sortOrder" label="Sort Order">
              <Input type="number" className="rounded-lg py-2" />
            </Form.Item>
            <Form.Item name="isActive" label="Status" valuePropName="checked">
              <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
            </Form.Item>
          </div>
        </Form>
      </div>
    </Modal>
  );
};

export const SizeChartModal = ({
  visible,
  onCancel,
  onSuccess,
}: SizeChartModalProps) => {
  const [form] = Form.useForm();
  const createSizeChartMutation = useCreateSizeChart();

  const handleSave = () => {
    form.validateFields().then((values) => {
      const formData = new FormData();
      formData.append("title", values.title);
      formData.append("isActive", String(values.isActive ?? true));

      if (values.image && values.image[0]?.originFileObj) {
        formData.append("image", values.image[0].originFileObj);
      }

      createSizeChartMutation.mutate(formData as any, {
        onSuccess: (response: any) => {
          const createdItem = response?.data || response;
          onSuccess({
            id: createdItem?.id || `new_${Date.now()}`,
            name: values.title, // Handled as name in selection callback
          });
          form.resetFields();
          onCancel();
        },
      });
    });
  };

  return (
    <Modal
      title={
        <span className="font-bold text-text-secondary">Add New Size Chart</span>
      }
      open={visible}
      onCancel={() => {
        form.resetFields();
        onCancel();
      }}
      onOk={handleSave}
      confirmLoading={createSizeChartMutation.isPending}
      okText="Save & Select"
      okButtonProps={{ className: "bg-primary hover:bg-primary/90" }}
    >
      <Form
        form={form}
        layout="vertical"
        className="mt-4"
        initialValues={{
          isActive: true,
        }}
      >
        <Form.Item
          name="title"
          label="Size Chart Title"
          rules={[{ required: true, message: "Please enter size chart title" }]}
        >
          <Input
            placeholder="e.g. Apparel Size Chart"
            className="rounded-lg py-2"
          />
        </Form.Item>

        <Form.Item
          name="image"
          label="Size Chart Image"
          rules={[
            { required: true, message: "Please upload size chart image" },
          ]}
        >
          <ImageFileField emit="array" allowRemove={false} spec="sizeChart" label="Size chart image" />
        </Form.Item>

        <Form.Item name="isActive" label="Status" valuePropName="checked">
          <div className="flex items-center gap-2 pt-1">
            <Switch defaultChecked />
            <span className="text-sm font-medium text-text-secondary">Active</span>
          </div>
        </Form.Item>
      </Form>
    </Modal>
  );
};


// ---------------------------------------------------------------------------
// BRAND / SHOP QUICK ADD (Prompt 3, section B). Same interaction as the
// category / size-chart modals: create, then hand the new item back so the
// product form can auto-select it. Only the backend's required field (name)
// plus the optional description are collected — full management lives
// elsewhere. Duplicate names are rejected by the backend (409) and surfaced
// by the create hooks' error toast; the modal stays open so the admin can fix
// the name.
// ---------------------------------------------------------------------------
interface QuickAddModalProps {
  visible: boolean;
  onCancel: () => void;
  onSuccess: (newItem: { id: string; name: string }) => void;
}

function QuickAddNameModal({
  visible,
  onCancel,
  onSuccess,
  title,
  nameLabel,
  placeholder,
  mutation,
}: QuickAddModalProps & {
  title: string;
  nameLabel: string;
  placeholder: string;
  mutation: {
    isPending: boolean;
    mutate: (
      payload: { name: string; description?: string },
      opts: { onSuccess: (res: any) => void; onSettled?: () => void },
    ) => void;
  };
}) {
  const [form] = Form.useForm();
  // Enter in the input (Form onFinish) and the OK button both call handleSave;
  // a ref (not just `isPending`, which only updates on the next render) stops a
  // fast double trigger from creating the record twice.
  const inFlight = useRef(false);

  const handleSave = () => {
    if (inFlight.current || mutation.isPending) return;
    form.validateFields().then((values) => {
      if (inFlight.current) return;
      const name = String(values.name ?? "").trim();
      const description = String(values.description ?? "").trim();
      inFlight.current = true;
      mutation.mutate(
        { name, ...(description && { description }) },
        {
          onSettled: () => {
            inFlight.current = false;
          },
          onSuccess: (response: any) => {
            // API envelope: { success, data: <record> }
            const created = response?.data ?? response;
            if (!created?.id) return;
            onSuccess({ id: created.id, name: created.name ?? name });
            form.resetFields();
            onCancel();
          },
        },
      );
    }).catch(() => undefined); // validation errors are shown inline on the fields
  };

  return (
    <Modal
      title={<span className="font-bold text-text-secondary">{title}</span>}
      open={visible}
      onCancel={() => {
        form.resetFields();
        onCancel();
      }}
      onOk={handleSave}
      confirmLoading={mutation.isPending}
      okText="Save & Select"
      okButtonProps={{ className: "bg-primary hover:bg-primary/90" }}
      width={520}
      destroyOnHidden
    >
      {/* React events bubble through portals: without this, pressing Enter in
          the modal would also submit the surrounding product form. */}
      <div onSubmit={(e) => e.stopPropagation()}>
      <Form form={form} layout="vertical" className="mt-4" onFinish={handleSave}>
        <Form.Item
          name="name"
          label={nameLabel}
          rules={[
            { required: true, whitespace: true, message: "Please enter a name" },
            { max: 120, message: "At most 120 characters" },
          ]}
        >
          <Input placeholder={placeholder} className="rounded-lg py-2" maxLength={120} autoFocus />
        </Form.Item>
        <Form.Item name="description" label="Description (optional)" rules={[{ max: 500 }]}>
          <Input.TextArea rows={2} maxLength={500} />
        </Form.Item>
      </Form>
      </div>
    </Modal>
  );
}

export const BrandQuickAddModal = (props: QuickAddModalProps) => {
  const mutation = useCreateBrand();
  return (
    <QuickAddNameModal
      {...props}
      title="Add Brand"
      nameLabel="Brand name"
      placeholder="e.g. Nike"
      mutation={mutation as any}
    />
  );
};

export const ShopQuickAddModal = (props: QuickAddModalProps) => {
  const mutation = useCreateStore();
  return (
    <QuickAddNameModal
      {...props}
      title="Add Shop"
      nameLabel="Shop name"
      placeholder="e.g. Dhanmondi Branch"
      mutation={mutation as any}
    />
  );
};
