"use client";
import AdminPageHeader from "../../../../_components/common/AdminPageHeader";

import { use } from "react";
import { Alert, Button, Skeleton, Tag } from "antd";
import Link from "next/link";
import CouponForm from "../_components/CouponForm";
import { useCoupon } from "@/hooks/useCoupons";
import { STATUS_COLOR, apiErrorMessage, detailViewState, type CouponStatus } from "../_components/couponAdmin";

interface Props {
  params: Promise<{ id: string }>;
}

export default function EditCouponPage({ params }: Props) {
  const { id } = use(params);
  const { data, isLoading, isError, error, refetch, isFetching } = useCoupon(id);
  const coupon = data?.data ?? data;
  const state = detailViewState({ isLoading, isError, coupon });

  if (state === "loading") {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  // Never fall through to the form on failure: an empty form here would look like "Create coupon".
  if (state === "error" || state === "empty") {
    return (
      <div className="space-y-5">
        <AdminPageHeader title="Edit Coupon" description="Update the details and save your changes." backHref="/admin/settings/coupon" backLabel="Back to coupons" />
        <div className="admin-card mx-auto">
          <Alert
            type={state === "error" ? "error" : "warning"}
            showIcon
            title={state === "error" ? "Could not load this coupon." : "This coupon was not found."}
            description={state === "error" ? apiErrorMessage(error, "Check your connection and try again.") : "It may have been deleted. Go back to the list and open another coupon."}
            action={
              state === "error" ? (
                <Button size="small" loading={isFetching} onClick={() => refetch()}>Retry</Button>
              ) : (
                <Link href="/admin/settings/coupon"><Button size="small">Back to coupons</Button></Link>
              )
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Edit Coupon" description="Update the details and save your changes." backHref="/admin/settings/coupon" backLabel="Back to coupons" />
      <div className="admin-card mx-auto">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {coupon?.isGenerated ? <Tag color="gold">System-generated</Tag> : <Tag>Manual</Tag>}
          <Tag color={STATUS_COLOR[coupon?.status as CouponStatus] ?? "default"}>{coupon?.status}</Tag>
          <span className="text-xs text-text-secondary/70">Used {coupon?.usedCount} / {coupon?.maxUses ?? "∞"}</span>
        </div>
        {coupon?.isGenerated && (
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
            <div><dt className="text-xs text-text-secondary/60">Customer</dt><dd>{coupon.ownerName ?? "—"}</dd></div>
            <div><dt className="text-xs text-text-secondary/60">Phone</dt><dd>{coupon.ownerPhoneMasked ?? "—"}</dd></div>
            <div><dt className="text-xs text-text-secondary/60">Source order</dt><dd>{coupon.sourceOrderNumber ?? "Deleted order"}</dd></div>
          </dl>
        )}
      </div>
      <CouponForm initialValues={coupon} isEditMode={true} couponId={id} />
    </div>
  );
}
