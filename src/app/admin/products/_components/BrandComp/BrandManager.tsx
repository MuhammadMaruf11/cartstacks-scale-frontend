"use client";

import Link from "next/link";
import { Alert, Button, Skeleton, Tabs, Tag } from "antd";
import { useQuery } from "@tanstack/react-query";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { Brand } from "@/hooks/useBrands";
import { apiErrorMessage, apiErrorStatus } from "@/lib/apiError";
import BrandForm from "./BrandForm";
import EntityShopsPanel from "../ShopComp/EntityShopsPanel";
import RelatedProductsTable from "../ShopComp/RelatedProductsTable";

// Brand workspace: details, the shops carrying it and the products using it.
export default function BrandManager({ id }: { id: string }) {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["brands", "detail", id],
    queryFn: async () => {
      const body = (await clientApi.get(endpoints.brands.detail(id))).data;
      return (body?.data ?? body) as Brand;
    },
    retry: (count, err) => apiErrorStatus(err) !== 404 && count < 2,
  });

  if (isLoading) return <Skeleton active paragraph={{ rows: 6 }} />;
  if (isError || !data) {
    const notFound = apiErrorStatus(error) === 404;
    return (
      <Alert
        type="error"
        showIcon
        title={notFound ? "Brand not found" : apiErrorMessage(error, "Could not load this brand")}
        action={
          notFound ? (
            <Link href="/admin/products/brands">
              <Button size="small">Back to brands</Button>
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

  const isPublic = data.isActive && (data.activeShopCount ?? 0) > 0;

  return (
    <div className="space-y-4">
      <div className="admin-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="admin-page-title">
              {data.name}{" "}
              <Tag color={data.isActive ? "green" : "default"} className="align-middle">
                {data.isActive ? "Active" : "Inactive"}
              </Tag>
            </h1>
            <p className="admin-page-desc">/brands/{data.slug}</p>
          </div>
          {isPublic && (
            <a href={`/brands/${data.slug}`} target="_blank" rel="noopener noreferrer">
              <Button>View public page</Button>
            </a>
          )}
        </div>
        {!isPublic && (
          <Alert
            className="mt-4!"
            type="warning"
            showIcon
            title="This brand has no public page right now"
            description={
              !data.isActive
                ? "It is inactive. Activate it (Overview tab) and make sure at least one active shop carries it."
                : "A brand page is only public while at least one ACTIVE shop carries the brand. Assign it to a shop in the Shops tab."
            }
          />
        )}
      </div>
      <div className="admin-card">
        <Tabs
          items={[
            { key: "overview", label: "Overview", children: <BrandForm brand={data} /> },
            {
              key: "shops",
              label: `Shops (${data._count?.stores ?? 0})`,
              children: <EntityShopsPanel kind="brand" id={id} />,
            },
            {
              key: "products",
              label: `Products (${data._count?.products ?? 0})`,
              children: <RelatedProductsTable filter={{ brandId: id }} />,
            },
          ]}
        />
      </div>
    </div>
  );
}
