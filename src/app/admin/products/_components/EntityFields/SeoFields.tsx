"use client";

import { Form, Input, Select } from "antd";
import ImageUrlField from "../AttributeComp/ImageUrlField";
import { HTTP_URL_RE, IMAGE_URL_RE } from "@/lib/slug";

// Shared SEO / social block for the Brand and Shop forms. Open Graph and
// Twitter cards on the storefront are built from these same fields (title,
// description, image) — there are intentionally no separate "og*" inputs.
// Field names match the backend DTOs: seoTitle, seoDescription, seoKeywords,
// seoImage, canonicalUrl.
export default function SeoFields({ imageFolder }: { imageFolder: string }) {
  return (
    <div className="space-y-1 rounded-lg border border-border-subtle bg-surface-bg/60 p-4">
      <div className="mb-2">
        <h3 className="admin-section-title">SEO &amp; social sharing</h3>
        <p className="text-xs text-text-secondary/70">
          Leave blank to fall back to the name, description and logo. The same values feed the
          Open Graph and Twitter cards.
        </p>
      </div>
      <Form.Item name="seoTitle" label="SEO title" extra="Recommended: up to 60 characters.">
        <Input maxLength={160} showCount />
      </Form.Item>
      <Form.Item name="seoDescription" label="SEO description" extra="Recommended: up to 160 characters.">
        <Input.TextArea rows={2} maxLength={320} showCount />
      </Form.Item>
      <Form.Item name="seoKeywords" label="SEO keywords" extra="Press Enter after each keyword.">
        <Select
          mode="tags"
          open={false}
          tokenSeparators={[","]}
          maxTagCount="responsive"
          placeholder="Add keywords"
        />
      </Form.Item>
      <div className="grid grid-cols-1 gap-x-4 md:grid-cols-2">
        <Form.Item
          name="seoImage"
          label="Social / SEO image"
          extra="Shown when the page is shared. Falls back to the logo."
          rules={[{ pattern: IMAGE_URL_RE, message: "Use an https:// image URL or upload one" }]}
        >
          <ImageUrlField folder={imageFolder} spec="seoImage" label="Social / SEO image" />
        </Form.Item>
        <Form.Item
          name="canonicalUrl"
          label="Canonical URL override"
          extra="Optional. Leave blank to use this page's own URL."
          rules={[{ pattern: HTTP_URL_RE, message: "Enter an absolute http(s) URL" }]}
        >
          <Input maxLength={500} placeholder="https://example.com/…" />
        </Form.Item>
      </div>
    </div>
  );
}
