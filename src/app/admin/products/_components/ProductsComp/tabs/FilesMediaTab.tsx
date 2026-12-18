"use client";

import { useFormContext, Controller } from "react-hook-form";
import { Input } from "antd";
import { ProductFormValues } from "../types";
import ImageDropzone from "../fields/ImageDropzone";
import VideoUrlPreview from "../fields/VideoUrlPreview";

export default function FilesMediaTab() {
  const { control, watch, setValue } = useFormContext<ProductFormValues>();
  const gallery = watch("gallery") || [];

  return (
    <div className="space-y-6">
      {/* Thumbnail */}
      <div>
        <label className="block text-sm font-medium text-text-secondary mb-2">
          Thumbnail Image
          <span className="ml-2 text-xs font-normal text-text-muted">
            Optional — if removed, the first gallery image is used.
          </span>
        </label>
        <Controller
          name="thumbnail"
          control={control}
          render={({ field }) => (
            <ImageDropzone
              value={field.value}
              onChange={field.onChange}
              maxCount={1}
              spec="productImage"
              label="Thumbnail"
            />
          )}
        />
      </div>

      {/* Gallery Images */}
      <div>
        <div className="flex justify-between items-center mb-2">
          <label className="text-sm font-medium text-text-secondary">
            Gallery Images
          </label>
          <span className="text-xs text-text-secondary/70">
            {gallery.length} / 10 images · the first image is the main one
          </span>
        </div>
        <Controller
          name="gallery"
          control={control}
          render={({ field }) => (
            <ImageDropzone
              multiple
              maxCount={10}
              spec="productImage"
              label="Gallery image"
              value={field.value}
              onChange={(files) => setValue("gallery", files, { shouldDirty: true })}
            />
          )}
        />
      </div>

      {/* Video URL */}
      <div>
        <label className="block text-sm font-medium text-text-secondary mb-1">
          Video URL
        </label>
        <Controller
          name="videoUrl"
          control={control}
          render={({ field }) => (
            <Input
              {...field}
              placeholder="https://www.youtube.com/watch?v=..."
              size="large"
            />
          )}
        />
        <VideoUrlPreview value={watch("videoUrl")} />
        <span className="text-xs text-text-muted mt-1 block">
          YouTube link recommended (plays on the product page). A direct .mp4/.webm/.ogg or Cloudinary video URL also plays; other links show as a "Watch product video" link. Leave blank to remove the video.
        </span>
      </div>
    </div>
  );
}
