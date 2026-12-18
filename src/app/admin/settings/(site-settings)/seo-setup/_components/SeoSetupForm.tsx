/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Form, Input, Button, Image, Select } from "antd";
import { PlusOutlined, DeleteOutlined, ArrowLeftOutlined, ArrowRightOutlined } from "@ant-design/icons";
import RichTextEditor from "@/app/admin/_components/common/RichTextEditor";
import ImageUploadField from "@/components/ui/image-uploader/ImageUploadField";

interface MetaImageCategory {
  category: string;
  images: string[];
}

interface SeoSetupFormProps {
  initialValues: {
    metaTitle: string;
    metaDescription: string;
    metaKeywords: string[];
    metaImages: MetaImageCategory[];
    canonicalUrl: string;
    authorName: string;
  };
  onFinish: (values: any) => void;
  isSaving?: boolean;
}

// One category group of meta images — a label plus an ordered list of
// uploaded images. Reordering is done with move-left/move-right buttons
// rather than drag-and-drop: there's no drag-reorder library anywhere else
// in this project, and adding one for a single admin settings field would
// be a bigger dependency footprint than this needs.
function MetaImageCategoryGroup({
  value,
  onChange,
  onRemove,
}: {
  value: MetaImageCategory;
  onChange: (next: MetaImageCategory) => void;
  onRemove: () => void;
}) {
  const removeImage = (index: number) => {
    const next = value.images.filter((_, i) => i !== index);
    onChange({ ...value, images: next });
  };

  const moveImage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= value.images.length) return;
    const next = [...value.images];
    [next[index], next[target]] = [next[target], next[index]];
    onChange({ ...value, images: next });
  };

  // A generous, but still finite, cap — "no arbitrary small hardcoded
  // limit such as 1 image" doesn't mean literally unbounded, just not the
  // previous single-image restriction.
  const atLimit = value.images.length >= 20;

  return (
    <div className="border border-border-subtle rounded-lg p-4 space-y-3">
      <div className="flex items-center gap-3">
        <Input
          value={value.category}
          onChange={(e) => onChange({ ...value, category: e.target.value })}
          placeholder="Category label (e.g. Social Share, Twitter Card, Homepage)"
          className="py-2 rounded-lg"
        />
        <Button danger type="text" icon={<DeleteOutlined />} onClick={onRemove}>
          Remove Category
        </Button>
      </div>

      {value.images.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {value.images.map((url, index) => (
            <div
              key={`${url}-${index}`}
              className="relative border border-border-subtle rounded-lg p-2 flex flex-col items-center gap-1"
            >
              <Image
                src={url}
                alt={`${value.category || "Meta"} image ${index + 1}`}
                width={96}
                height={72}
                className="object-cover rounded"
              />
              <div className="flex items-center gap-1">
                <Button
                  size="small"
                  type="text"
                  icon={<ArrowLeftOutlined />}
                  disabled={index === 0}
                  onClick={() => moveImage(index, -1)}
                />
                <Button
                  size="small"
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() => removeImage(index)}
                />
                <Button
                  size="small"
                  type="text"
                  icon={<ArrowRightOutlined />}
                  disabled={index === value.images.length - 1}
                  onClick={() => moveImage(index, 1)}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {atLimit ? (
        <p className="text-xs text-text-muted">Limit reached for this category (20 images)</p>
      ) : (
        <ImageUploadField
          folder="seo/meta-images"
          spec="seoImage"
          label="Meta image"
          onChange={(url) => url && onChange({ ...value, images: [...value.images, url] })}
        />
      )}
    </div>
  );
}

function MetaImagesField({ form }: { form: any }) {
  const groups: MetaImageCategory[] = Form.useWatch("metaImages", form) ?? [];

  const addGroup = () =>
    form.setFieldsValue({
      metaImages: [...groups, { category: "", images: [] }],
    });
  const updateGroup = (index: number, next: MetaImageCategory) =>
    form.setFieldsValue({
      metaImages: groups.map((g, i) => (i === index ? next : g)),
    });
  const removeGroup = (index: number) =>
    form.setFieldsValue({ metaImages: groups.filter((_, i) => i !== index) });

  return (
    <div className="space-y-3">
      {groups.map((group, index) => (
        <MetaImageCategoryGroup
          key={index}
          value={group}
          onChange={(next) => updateGroup(index, next)}
          onRemove={() => removeGroup(index)}
        />
      ))}
      <Button icon={<PlusOutlined />} onClick={addGroup}>
        Add Image Category
      </Button>
    </div>
  );
}

export default function SeoSetupForm({
  initialValues,
  onFinish,
  isSaving,
}: SeoSetupFormProps) {
  const [form] = Form.useForm();

  return (
    <div className="admin-card">
      <Form
        form={form}
        layout="vertical"
        initialValues={initialValues}
        onFinish={onFinish}
        className="space-y-6"
      >
        {/* Basic SEO Meta Section */}
        <div>
          <h3 className="text-base font-semibold text-text-secondary mb-4 pb-2 border-b border-border-subtle">
            Core Meta Tags
          </h3>

          <Form.Item
            name="metaTitle"
            label="Meta Title"
            rules={[{ required: true, message: "Please enter meta title" }]}
          >
            <Input
              placeholder="e.g. CartStacks Scale - Online Shopping"
              className="py-2 rounded-lg"
            />
          </Form.Item>

          <Form.Item
            name="metaDescription"
            label={
              <span className="font-semibold text-text-secondary">
                Meta Description (Rich Text)
              </span>
            }
            rules={[
              { required: true, message: "Meta description is required" },
            ]}
            className="mt-4"
          >
            <RichTextEditor
              placeholder="Write a concise meta description for search engines..."
              height={200}
            />
          </Form.Item>

          <Form.Item
            name="metaKeywords"
            label="Meta Keywords"
            rules={[
              { required: true, message: "Please add at least one keyword" },
            ]}
            className="mt-4"
          >
            <Select
              mode="tags"
              tokenSeparators={[","]}
              placeholder="Type a keyword and press Enter — e.g. ecommerce, react, web agency"
              className="w-full"
            />
          </Form.Item>
        </div>

        {/* Open Graph & Advanced SEO Section */}
        <div>
          <h3 className="text-base font-semibold text-text-secondary mb-4 pb-2 border-b border-border-subtle">
            Open Graph & Advanced Settings
          </h3>

          <Form.Item
            label="Meta / Share Images — optional, grouped by category"
            name="metaImages"
          >
            <MetaImagesField form={form} />
          </Form.Item>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Form.Item name="canonicalUrl" label="Canonical URL">
              <Input
                placeholder="https://yourdomain.com"
                className="py-2 rounded-lg"
              />
            </Form.Item>

            <Form.Item name="authorName" label="Author / Publisher Name">
              <Input
                placeholder="e.g. CartStacks Scale Team"
                className="py-2 rounded-lg"
              />
            </Form.Item>
          </div>
        </div>

        {/* Action Button */}
        <div className="flex justify-end pt-4 border-t border-border-subtle">
          <Button
            type="primary"
            htmlType="submit"
            loading={isSaving}
            className="bg-primary hover:bg-primary/90 px-8 h-10 rounded-lg font-semibold"
          >
            Save Changes
          </Button>
        </div>
      </Form>
    </div>
  );
}
