/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
"use client";

import { useState } from "react";
import { Button, Input, Upload } from "antd";
import toast from "react-hot-toast";
import { UploadOutlined, DeleteOutlined } from "@ant-design/icons";
import { mediaService } from "@/services/mediaService";
import { IMAGE_ACCEPT, validateImageFile, imageUploadErrorMessage } from "@/lib/imageUpload";
import ImageUploadField from "@/components/ui/image-uploader/ImageUploadField";
import type { ImageSpec, ImageSpecKey } from "@/lib/imageSpecs";

interface ImageUrlFieldProps {
  value?: string | null;
  onChange?: (url: string | undefined) => void;
  folder?: string;
  /** "image" shows a thumbnail preview; anything else only shows the link */
  accept?: "image" | "document" | "any";
  placeholder?: string;
  compact?: boolean;
  /** recommended size/ratio hint for this field's purpose (image mode) */
  spec?: ImageSpecKey | ImageSpec;
  label?: string;
}

// Uploads through the existing Media module (Cloudinary-backed, images only)
// and stores the returned URL. Non-image files (documents) can be linked by
// pasting a URL — the media endpoint only accepts images.
export default function ImageUrlField(props: ImageUrlFieldProps) {
  // Image fields use the shared uploader (preview, progress, replace/remove,
  // size hint); only document-style links keep the plain URL + button layout.
  if ((props.accept ?? "image") === "image") {
    return (
      <ImageUploadField
        value={props.value}
        onChange={props.onChange}
        folder={props.folder ?? "attributes"}
        spec={props.spec}
        label={props.label}
        compact={props.compact}
        allowUrl
        urlPlaceholder={props.placeholder}
      />
    );
  }
  return <LegacyLinkField {...props} />;
}

function LegacyLinkField({
  value,
  onChange,
  folder = "attributes",
  accept = "image",
  placeholder = "https://… or upload",
  compact = false,
}: ImageUrlFieldProps) {
  const [uploading, setUploading] = useState(false);

  const upload = async (file: File) => {
    if (uploading) return false; // one upload at a time
    if (accept === "image") {
      const invalid = validateImageFile(file);
      if (invalid) {
        toast.error(invalid);
        return false;
      }
    }
    try {
      setUploading(true);
      const body = await mediaService.upload(file, folder);
      const media = body?.data ?? body;
      const url: string | undefined = media?.secureUrl || media?.url;
      if (!url) throw new Error("Upload did not return a URL");
      onChange?.(url);
    } catch (err: any) {
      toast.error(
        imageUploadErrorMessage(err, err?.message || "Upload failed"),
      );
    } finally {
      setUploading(false);
    }
    return false;
  };

  const showPreview = accept === "image" && !!value;

  return (
    <div className="flex items-center gap-2">
      {showPreview && (
        <img
          src={value as string}
          alt=""
          className={`${compact ? "h-8 w-8" : "h-10 w-10"} shrink-0 rounded border border-border-subtle object-cover`}
        />
      )}
      <Input
        value={value ?? ""}
        onChange={(e) => onChange?.(e.target.value || undefined)}
        placeholder={placeholder}
        className="min-w-0 flex-1"
      />
      <Upload
        accept={accept === "image" ? IMAGE_ACCEPT : undefined}
        disabled={uploading}
        showUploadList={false}
        beforeUpload={upload}
        maxCount={1}
      >
        <Button icon={<UploadOutlined />} loading={uploading} aria-label="Upload file" />
      </Upload>
      {value ? (
        <Button
          icon={<DeleteOutlined />}
          onClick={() => onChange?.(undefined)}
          aria-label="Clear"
        />
      ) : null}
    </div>
  );
}
