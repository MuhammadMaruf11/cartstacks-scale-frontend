/* eslint-disable react-hooks/incompatible-library */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input, Form, Switch, InputNumber, TreeSelect } from "antd";
import toast from "react-hot-toast";
import { CategoryPayload } from "./types/category";
import { CategoryFormData, categorySchema } from "./schemas/categorySchema";
import {
  useCreateCategory,
  useUpdateCategory,
  useCategoryAdminTree,
} from "@/hooks/useCategories";
import {
  asTree,
  findNode,
  pathNames,
  subtreeIds,
  toTreeSelectData,
} from "@/lib/categoryTree";
import { useAutoSlug } from "@/hooks/useAutoSlug";
import ImageFileField from "@/components/ui/image-uploader/ImageFileField";

interface CategoryFormProps {
  id?: string;
  data?: CategoryPayload;
}

const CategoryForm = ({ id, data }: CategoryFormProps) => {
  const router = useRouter();
  // "Add child" links open this form with ?parentId=<category> preselected.
  const presetParentId = useSearchParams().get("parentId");

  const { mutate: createCategory, isPending: isCreating } = useCreateCategory();
  const { mutate: updateCategory, isPending: isUpdating } = useUpdateCategory();

  const { control, handleSubmit, watch, setValue } = useForm<CategoryFormData>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: data?.name ?? "",
      slug: data?.slug ?? "",
      description: data?.description ?? "",
      image: data?.image ?? "",
      imageFile: data?.image
        ? [
            {
              uid: "-1",
              name: "image.png",
              status: "done",
              url: data.image,
            },
          ]
        : [],
      parentId: data?.parentId ?? (!id ? presetParentId : null) ?? null,
      isActive: data?.isActive ?? true,
      sortOrder: data?.sortOrder ?? 0,
      seoTitle: data?.seoTitle ?? "",
      seoDescription: data?.seoDescription ?? "",
      canonicalUrl: data?.canonicalUrl ?? "",
    },
  });

  const { handleNameChange } = useAutoSlug({ watch, setValue });

  // UNLIMITED CATEGORY TREE (Prompt 3.3) — the parent can be ANY existing
  // category at ANY depth: the picker is built from the full tree (not just the
  // first level). While editing, the category itself and its whole subtree are
  // shown disabled so a category can't become its own parent or move under its
  // own descendant (the backend also rejects cycles — see
  // CategoriesService.assertNoCycle() — this is the UX counterpart).
  const { data: treeRes } = useCategoryAdminTree();
  const tree = useMemo(() => asTree(treeRes), [treeRes]);
  const blocked = useMemo(
    () => (id ? subtreeIds(findNode(tree, id)) : new Set<string>()),
    [tree, id],
  );
  const parentTreeData = useMemo(
    () => toTreeSelectData(tree, { excludeIds: blocked }),
    [tree, blocked],
  );
  const selectedParentId = watch("parentId");
  const parentPath = selectedParentId ? pathNames(tree, selectedParentId) : [];

  const onSubmit = async (formData: CategoryFormData) => {
    const payloadData = new FormData();

    payloadData.append("name", formData.name);
    payloadData.append("slug", formData.slug);
    payloadData.append("isActive", String(formData.isActive));
    payloadData.append("sortOrder", String(Number(formData.sortOrder) || 0));

    if (formData.description) {
      payloadData.append("description", formData.description);
    }
    // always sent (blank clears) so SEO text can be removed when editing
    payloadData.append("seoTitle", formData.seoTitle ?? "");
    payloadData.append("seoDescription", formData.seoDescription ?? "");
    payloadData.append("canonicalUrl", (formData.canonicalUrl ?? "").trim());
    if (formData.parentId !== null && formData.parentId !== undefined) {
      payloadData.append("parentId", String(formData.parentId));
    } else if (id) {
      // Editing: an explicit empty value means "move to the root". Omitting the
      // field would leave the current parent unchanged.
      payloadData.append("parentId", "");
    }

    // নতুন কোনো ইমেজ সিলেক্ট করা হয়ে থাকলে সেটি FormData-তে অ্যাপেন্ড হবে
    if (formData.imageFile && formData.imageFile.length > 0) {
      const file = formData.imageFile[0].originFileObj;
      if (file) {
        payloadData.append("image", file);
      }
    } else if (id) {
      // The image was removed in the form: send an explicit empty URL so the
      // existing update API clears it (omitting it would keep the old image).
      payloadData.append("image", "");
    }

    try {
      if (id) {
        await updateCategory(
          {
            id,
            formData: payloadData,
          },
          {
            onSuccess: () => {
              router.push("/admin/products/categories");
            },
          },
        );
      } else {
        await createCategory(payloadData, {
          onSuccess: () => {
            router.push("/admin/products/categories");
          },
        });
      }
    } catch (error: any) {
      toast.error(
        error?.message || error?.error?.message || "Something went wrong",
      );
      console.error("Submission failed:", error);
    }
  };

  return (
    <div className="admin-card">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Category Name */}
          <Controller
            name="name"
            control={control}
            render={({ field, fieldState: { error } }) => (
              <Form.Item
                label="Category Name"
                validateStatus={error ? "error" : ""}
                help={error?.message}
                required
              >
                <Input
                  {...field}
                  placeholder="e.g. Winter Fashion"
                  onChange={(e) => handleNameChange(e, field.onChange)}
                  className="px-4 py-2 border border-border-subtle rounded-lg"
                />
              </Form.Item>
            )}
          />

          {/* Slug */}
          <Controller
            name="slug"
            control={control}
            render={({ field, fieldState: { error } }) => (
              <Form.Item
                label="Slug"
                validateStatus={error ? "error" : ""}
                help={error?.message}
                required
              >
                <Input
                  {...field}
                  placeholder="e.g. winter-fashion"
                  className="px-4 py-2 border border-border-subtle rounded-lg"
                />
              </Form.Item>
            )}
          />

          {/* Sort Order */}
          <Controller
            name="sortOrder"
            control={control}
            render={({ field, fieldState: { error } }) => (
              <Form.Item
                label="Sort Order"
                validateStatus={error ? "error" : ""}
                help={error?.message}
              >
                <InputNumber
                  {...field}
                  placeholder="e.g. 1"
                  className="w-full px-2 py-1 border border-border-subtle rounded-lg"
                />
              </Form.Item>
            )}
          />

          {/* Parent category — any depth; empty = root category */}
          <Controller
            name="parentId"
            control={control}
            render={({ field: { value, onChange } }) => (
              <Form.Item
                label="Parent Category"
                extra={
                  parentPath.length > 0
                    ? `New position: ${[...parentPath, watch("name") || "this category"].join(" › ")}`
                    : "No Parent — this will be a root (top-level) category."
                }
              >
                <TreeSelect
                  allowClear
                  showSearch
                  treeNodeFilterProp="title"
                  treeDefaultExpandAll={false}
                  placeholder="No Parent (root category)"
                  value={value || undefined}
                  onChange={(v) => onChange(v ?? null)}
                  treeData={parentTreeData}
                  styles={{
                    popup: { root: { maxHeight: 360, overflow: "auto", backgroundColor: "white" } },
                  }}
                />
              </Form.Item>
            )}
          />

          <Controller
            name="isActive"
            control={control}
            render={({ field: { value, onChange, ...field } }) => (
              <Form.Item label="Status">
                <Switch
                  {...field}
                  checked={value}
                  onChange={onChange}
                  checkedChildren="Active"
                  unCheckedChildren="Inactive"
                />
              </Form.Item>
            )}
          />

          {/* Category Image */}
          <Controller
            name="imageFile"
            control={control}
            render={({ field: { value, onChange } }) => (
              <Form.Item label="Category Image" className="md:col-span-2">
                <ImageFileField
                  emit="array"
                  spec="categoryImage"
                  label="Category image"
                  value={value}
                  onChange={onChange}
                />
              </Form.Item>
            )}
          />

          {/* Description */}
          <Controller
            name="description"
            control={control}
            render={({ field, fieldState: { error } }) => (
              <Form.Item
                label="Description"
                validateStatus={error ? "error" : ""}
                help={error?.message}
                className="md:col-span-2"
              >
                <Input.TextArea
                  {...field}
                  value={field.value ?? ""}
                  rows={3}
                  placeholder="Enter category description..."
                  className="px-4 py-2 border border-border-subtle rounded-lg"
                />
              </Form.Item>
            )}
          />

          {/* SEO Title */}
          <Controller
            name="seoTitle"
            control={control}
            render={({ field, fieldState: { error } }) => (
              <Form.Item
                label="SEO Title"
                validateStatus={error ? "error" : ""}
                help={error?.message}
              >
                <Input
                  {...field}
                  value={field.value ?? ""}
                  placeholder="SEO title"
                  className="px-4 py-2 border border-border-subtle rounded-lg"
                />
              </Form.Item>
            )}
          />

          {/* SEO Description */}
          <Controller
            name="seoDescription"
            control={control}
            render={({ field, fieldState: { error } }) => (
              <Form.Item
                label="SEO Description"
                validateStatus={error ? "error" : ""}
                help={error?.message}
              >
                <Input
                  {...field}
                  value={field.value ?? ""}
                  placeholder="SEO description"
                  className="px-4 py-2 border border-border-subtle rounded-lg"
                />
              </Form.Item>
            )}
          />
          {/* Canonical override */}
          <Controller
            name="canonicalUrl"
            control={control}
            render={({ field, fieldState: { error } }) => (
              <Form.Item
                label="Canonical URL override (optional)"
                validateStatus={error ? "error" : ""}
                help={
                  error?.message ??
                  "Leave blank to use this category's own page URL. Only a URL on your own site is used."
                }
              >
                <Input
                  {...field}
                  value={field.value ?? ""}
                  maxLength={500}
                  placeholder="https://your-store.com/categories/…"
                  className="px-4 py-2 border border-border-subtle rounded-lg"
                />
              </Form.Item>
            )}
          />
        </div>

        {/* Buttons */}
        <div className="flex gap-3 pt-4">
          <Button
            type="primary"
            htmlType="submit"
            loading={isCreating || isUpdating}
            className="bg-primary hover:bg-primary/90 px-6 py-2 rounded-lg transition-colors duration-200"
          >
            {id ? "Update Category" : "Create Category"}
          </Button>
          <Button
            onClick={() => router.back()}
            className="border border-border-subtle text-text-secondary px-6 py-2 rounded-lg"
          >
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
};

export default CategoryForm;
