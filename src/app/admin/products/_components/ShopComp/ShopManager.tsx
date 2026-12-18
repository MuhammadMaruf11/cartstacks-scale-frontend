"use client";

import Link from "next/link";
import { Alert, Button, Skeleton, Tabs, Tag } from "antd";
import { useShopDetail } from "@/hooks/useShopEcosystem";
import { apiErrorMessage, apiErrorStatus } from "@/lib/apiError";
import ShopForm from "./ShopForm";
import ShopProductsTab from "./ShopProductsTab";
import ShopCategoriesTab from "./ShopCategoriesTab";
import ShopBrandsTab from "./ShopBrandsTab";

// Shop workspace: identity + the Products / Categories / Brands the shop owns.
export default function ShopManager({ id }: { id: string }) {
  const { data: shop, isLoading, isError, error, refetch } = useShopDetail(id);

  if (isLoading) return <Skeleton active paragraph={{ rows: 8 }} />;
  if (isError || !shop) {
    const notFound = apiErrorStatus(error) === 404;
    return (
      <Alert
        type="error"
        showIcon
        title={notFound ? "Shop not found" : apiErrorMessage(error, "Could not load this shop")}
        action={
          notFound ? (
            <Link href="/admin/products/stores">
              <Button size="small">Back to shops</Button>
            </Link>
          ) : (
            <Button size="small" onClick={() => refetch()}>
              Retry
            </Button>
          )
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
          <h1 className="admin-page-title">
            {shop.name}{" "}
            <Tag color={shop.isActive ? "green" : "default"} className="align-middle">
              {shop.isActive ? "Public" : "Hidden"}
            </Tag>
          </h1>
          <p className="admin-page-desc">/shops/{shop.slug}</p>
        </div>
        {shop.isActive && (
          <a href={`/shops/${shop.slug}`} target="_blank" rel="noopener noreferrer">
            <Button>View public page</Button>
          </a>
        )}
      </div>

      <div className="admin-card">
        <Tabs
          items={[
            { key: "overview", label: "Overview", children: <ShopForm shop={shop} /> },
            {
              key: "products",
              label: `Products (${shop._count?.products ?? 0})`,
              children: <ShopProductsTab shop={shop} />,
            },
            {
              key: "categories",
              label: `Categories (${shop._count?.categories ?? 0} linked · covers ${shop.coveredCategoryCount ?? 0})`,
              children: <ShopCategoriesTab shop={shop} />,
            },
            {
              key: "brands",
              label: `Brands (${shop._count?.brands ?? 0})`,
              children: <ShopBrandsTab shop={shop} />,
            },
          ]}
        />
      </div>
    </div>
  );
}
