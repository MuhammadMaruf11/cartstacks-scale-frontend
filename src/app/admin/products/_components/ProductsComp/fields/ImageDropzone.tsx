"use client";

import ImageFileField, { type FileFieldItem, type ImageFileFieldProps } from "@/components/ui/image-uploader/ImageFileField";

// PRODUCT IMAGES — thin wrapper kept so existing imports keep working. The
// implementation (preview grid, replace/remove, ordering, validation, size
// hints) now lives in the shared uploader: components/ui/image-uploader.
export type DropzoneItem = FileFieldItem;

export default function ImageDropzone(props: ImageFileFieldProps) {
  return <ImageFileField {...props} />;
}
