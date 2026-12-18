"use client";

import { Skeleton } from "antd";

interface FormAndTableLoaderProps {
  type?: "table" | "form";
}

export default function FormAndTableLoader({
  type = "table",
}: FormAndTableLoaderProps) {
  if (type === "form") {
    return (
      <div className="admin-card space-y-6 max-w-xl mx-auto">
        {/* Form Title Skeleton */}
        <div className="space-y-2 mb-6">
          <Skeleton.Input active size="large" className="w-48 rounded-lg" />
          <Skeleton.Input active size="small" className="w-72 rounded-lg" />
        </div>

        {/* Input Field Skeletons */}
        {[1, 2, 3, 4].map((field) => (
          <div key={field} className="space-y-2">
            <Skeleton.Input active size="small" className="w-28 rounded-md" />
            <Skeleton.Input active size="large" className="w-full rounded-xl" />
          </div>
        ))}

        {/* Submit Button Skeleton */}
        <div className="pt-4">
          <Skeleton.Button
            active
            size="large"
            block
            className="rounded-xl h-12"
          />
        </div>
      </div>
    );
  }

  // ডিফল্ট টেবিল স্কেলিটন
  return (
    <div className="admin-card space-y-4">
      {/* Header Search & Button row */}
      <div className="flex items-center justify-between mb-6">
        <Skeleton.Input active size="large" className="w-64 rounded-xl" />
        <Skeleton.Button
          active
          size="large"
          shape="default"
          className="rounded-xl"
        />
      </div>

      {/* Table Rows Skeleton */}
      <div className="space-y-3">
        <Skeleton
          active
          title={false}
          paragraph={{ rows: 1 }}
          className="mb-4"
        />
        {[1, 2, 3, 4, 5, 6].map((row) => (
          <div
            key={row}
            className="flex items-center justify-between py-3 border-b border-border-subtle"
          >
            <Skeleton.Avatar
              active
              size="small"
              shape="square"
              className="rounded-lg"
            />
            <Skeleton.Input active size="small" className="w-1/4" />
            <Skeleton.Input active size="small" className="w-1/6" />
            <Skeleton.Button
              active
              size="small"
              shape="round"
              className="w-20"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
