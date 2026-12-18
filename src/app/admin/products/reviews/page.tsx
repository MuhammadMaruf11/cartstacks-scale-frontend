/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Alert, Button, Image, Input, Popconfirm, Select, Table, Tag } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { StarRating } from "@/components/ui/StarRating";
import { usePermissions } from "@/hooks/usePermissions";
import {
  useAdminReviews,
  useDeleteReview,
  useSetReviewPhotoStatus,
  useSetReviewVisibility,
} from "@/hooks/useReviews";
import { apiErrorMessage } from "@/lib/apiError";

const PAGE_SIZE = 20;

// REVIEWS (Prompt 5–6) — moderation. Reviews can only be CREATED by verified
// customers on the storefront; here staff can hide/show or delete them.
// Viewing needs `reviews.view`, changes need `reviews.moderate` (enforced by
// the API as well as hidden here).
export default function AdminReviewsPage() {
  const { hasPermission } = usePermissions();
  const canModerate = hasPermission("reviews.moderate");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [rating, setRating] = useState<number | undefined>();
  const [visible, setVisible] = useState<boolean | undefined>();

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading, isFetching, isError, error, refetch } = useAdminReviews({
    page,
    limit: PAGE_SIZE,
    search: debounced || undefined,
    rating,
    isVisible: visible,
  });
  const setVisibility = useSetReviewVisibility();
  const del = useDeleteReview();
  const setPhoto = useSetReviewPhotoStatus();
  const filtered = !!debounced || rating !== undefined || visible !== undefined;

  const columns = [
    {
      title: "Product",
      key: "product",
      render: (_: unknown, r: any) => (
        <Link href={`/products/${r.product.slug}#reviews`} target="_blank" className="font-medium hover:text-primary">
          {r.product.name}
        </Link>
      ),
    },
    {
      title: "Review",
      key: "review",
      render: (_: unknown, r: any) => (
        <div className="max-w-md space-y-1">
          <StarRating value={r.rating} size={14} />
          {r.title && <p className="font-medium">{r.title}</p>}
          {r.comment && <p className="whitespace-pre-line text-sm text-text-secondary/80">{r.comment}</p>}
          {/* Customer photos: inspect full size, approve or reject each one. Pending/rejected
              photos are never public. Moderating a photo does not change the review or its
              verified-purchase status. */}
          {r.images?.length > 0 && (
            <Image.PreviewGroup>
              <div className="flex flex-wrap gap-2 pt-1">
                {r.images.map((img: any) => (
                  <div key={img.id} className="w-20 space-y-1">
                    <Image src={img.thumbUrl} alt="" width={80} height={80} preview={{ src: img.displayUrl }} style={{ objectFit: "cover", borderRadius: 6 }} />
                    <Tag color={img.status === "APPROVED" ? "green" : img.status === "REJECTED" ? "red" : "gold"} className="!m-0 !text-[10px]">
                      {img.status}
                    </Tag>
                    {canModerate && (
                      <div className="flex gap-1">
                        <Button size="small" type="text" disabled={img.status === "APPROVED" || setPhoto.isPending} onClick={() => setPhoto.mutate({ imageId: img.id, status: "APPROVED" })}>
                          ✓
                        </Button>
                        <Button size="small" type="text" danger disabled={img.status === "REJECTED" || setPhoto.isPending} onClick={() => setPhoto.mutate({ imageId: img.id, status: "REJECTED" })}>
                          ✕
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Image.PreviewGroup>
          )}
        </div>
      ),
    },
    {
      title: "Customer",
      key: "customer",
      width: 190,
      render: (_: unknown, r: any) => (
        <div>
          <div>{r.customer?.name ?? r.reviewerName}</div>
          <div className="text-xs text-text-muted">{r.customer?.email}</div>
        </div>
      ),
    },
    {
      title: "Date",
      key: "date",
      width: 110,
      render: (_: unknown, r: any) => new Date(r.createdAt).toLocaleDateString("en-GB"),
    },
    {
      title: "Status",
      key: "status",
      width: 100,
      render: (_: unknown, r: any) => (
        <Tag color={r.isVisible ? "green" : "default"}>{r.isVisible ? "Visible" : "Hidden"}</Tag>
      ),
    },
    ...(canModerate
      ? [
          {
            title: "Action",
            key: "action",
            width: 190,
            render: (_: unknown, r: any) => (
              <div className="flex gap-2">
                <Button
                  size="small"
                  loading={setVisibility.isPending && setVisibility.variables?.id === r.id}
                  onClick={() => setVisibility.mutate({ id: r.id, isVisible: !r.isVisible })}
                >
                  {r.isVisible ? "Hide" : "Show"}
                </Button>
                <Popconfirm
                  title="Delete this review?"
                  description="This permanently removes the review. The customer will then be able to submit a new one for this product."
                  okText="Delete"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => del.mutate(r.id)}
                >
                  <Button size="small" danger loading={del.isPending && del.variables === r.id}>
                    Delete
                  </Button>
                </Popconfirm>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div>
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Customer Reviews</h1>
        <p className="admin-page-desc">
          Only customers with a delivered order can review a product. Hide a review to remove it from the storefront
          and the rating average without deleting it.
        </p>
</div>
      </div>

      <div className="admin-card">
        <div className="mb-5 flex flex-wrap gap-3">
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Search product, customer or text…"
            aria-label="Search reviews"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-72"
          />
          <Select
            allowClear
            placeholder="Rating"
            aria-label="Filter by rating"
            className="w-32"
            value={rating}
            onChange={(v) => {
              setRating(v);
              setPage(1);
            }}
            options={[5, 4, 3, 2, 1].map((n) => ({ label: `${n} star${n > 1 ? "s" : ""}`, value: n }))}
          />
          <Select
            allowClear
            placeholder="Status"
            aria-label="Filter by status"
            className="w-36"
            value={visible}
            onChange={(v) => {
              setVisible(v);
              setPage(1);
            }}
            options={[
              { label: "Visible", value: true },
              { label: "Hidden", value: false },
            ]}
          />
        </div>

        {isError && (
          <Alert
            className="mb-4"
            type="error"
            showIcon
            title={apiErrorMessage(error, "Could not load reviews")}
            action={
              <Button size="small" onClick={() => refetch()}>
                Retry
              </Button>
            }
          />
        )}

        <div className="overflow-x-auto rounded-lg border border-border-subtle">
          <Table
            columns={columns as any}
            dataSource={data?.data ?? []}
            rowKey="id"
            loading={isLoading || isFetching}
            pagination={{
              current: page,
              pageSize: PAGE_SIZE,
              total: data?.meta?.total ?? 0,
              onChange: setPage,
              showSizeChanger: false,
            }}
            locale={{
              emptyText: isError
                ? "Reviews could not be loaded."
                : filtered
                  ? "No reviews match your filters."
                  : "No reviews yet.",
            }}
          />
        </div>
      </div>
    </div>
  );
}
