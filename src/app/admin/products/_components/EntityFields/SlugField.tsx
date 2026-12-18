"use client";

import { Alert, Form, Input } from "antd";
import { SLUG_RE } from "@/lib/slug";

// Editable, validated public-URL segment. `publicPrefix` is shown as context
// (e.g. "/brands/"). On edit, changing the saved slug warns that the old URL
// stops working (there is no redirect table).
export default function SlugField({
  publicPrefix,
  savedSlug,
  currentSlug,
  onUserEdit,
}: {
  publicPrefix: string;
  savedSlug?: string;
  currentSlug?: string;
  onUserEdit?: () => void;
}) {
  const changed = !!savedSlug && !!currentSlug && currentSlug !== savedSlug;
  return (
    <>
      <Form.Item
        name="slug"
        label="URL slug"
        extra={`Public address: ${publicPrefix}${currentSlug || "…"}`}
        rules={[
          { pattern: SLUG_RE, message: "Lowercase letters, numbers and single hyphens only" },
          { max: 140, message: "Slug is too long" },
        ]}
      >
        <Input maxLength={140} onChange={onUserEdit} autoComplete="off" />
      </Form.Item>
      {changed && (
        <Alert
          type="warning"
          showIcon
          className="mb-4!"
          title="Changing the slug changes the public URL"
          description="Existing links and bookmarks to the old address will stop working."
        />
      )}
    </>
  );
}
