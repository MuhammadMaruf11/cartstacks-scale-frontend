/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicCategory } from "@/lib/seoServer";
import { categoryBreadcrumb, categoryMetadata } from "@/lib/catalogSeo";
import JsonLd from "@/components/seo/JsonLd";
import Image from "next/image";
import Link from "next/link";
import { getProductsWithMeta } from "@/services/productService";
import { mapProductToCardProps } from "@/services/productTransformer";
import { ProductProps } from "@/types";
import ProductComp from "../_components";
import { categoryListQuery } from "@/lib/categoryListing";
import QuestionsSection from "@/components/common/QuestionsSection";
import { faqJsonLd, getPublicQA } from "@/services/questionsPublicService";

export const revalidate = 60;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; sortBy?: string; limit?: string }>;
}): Promise<Metadata> {
  return categoryMetadata((await params).slug, await searchParams);
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; sortBy?: string; limit?: string }>;
}) {
  const slug = (await params).slug;
  const {
    page: pageParam,
    sortBy: sortParam,
    limit: limitParam,
  } = await searchParams;

  // Throws on a backend failure (HTTP 5xx, retried later by crawlers); null only for a real 404.
  const category = await getPublicCategory(slug);
  if (!category) notFound();

  // Shared with generateMetadata (lib/categoryListing.ts): both must send the
  // identical request so the backend is asked once, not twice.
  const listQuery = categoryListQuery(category.id, {
    page: pageParam,
    sortBy: sortParam,
    limit: limitParam,
  });
  const { page, limit, sortBy } = listQuery;

  let rawProducts: any[] = [];
  let meta = { total: 0, page: 1, limit, totalPages: 0 };
  try {
    const result = await getProductsWithMeta(listQuery);
    rawProducts = result.data;
    meta = result.meta;
  } catch {
    rawProducts = [];
  }

  const products: ProductProps[] = rawProducts.map(mapProductToCardProps);

  const breadcrumb = categoryBreadcrumb(category);
  const qa = await getPublicQA({ categoryId: category.id });

  return (
    <div className="pt-32 pb-8">
      <JsonLd data={breadcrumb} />
      <JsonLd data={faqJsonLd(qa)} />
      {/* Breadcrumb */}
      <div className="container mx-auto px-4 mb-4 text-sm text-gray-500 flex items-center gap-2 flex-wrap">
        <Link href="/" className="hover:text-black">
          Home
        </Link>
        <span>{">"}</span>
        <Link href="/categories" className="hover:text-black">
          All Categories
        </Link>
        {(category.ancestors ?? []).map(
          (a: { id: string; name: string; slug: string }) => (
            <span key={a.id} className="flex items-center gap-2">
              <span>{">"}</span>
              <Link href={`/categories/${a.slug}`} className="hover:text-black">
                {a.name}
              </Link>
            </span>
          ),
        )}
        <span>{">"}</span>
        <span className="text-primary font-medium">{category.name}</span>
      </div>

      {/* Category Image as Banner / Header */}
      <div className="container mx-auto px-4 mb-8">
        {category.image ? (
          <div className="relative w-full  rounded-xl overflow-hidden flex items-center justify-center text-center p-3 sm:p-6">
            <Image
              src={category.image}
              alt={category.name}
              height={480}
              width={1688}
              className="max-h-120 object-cover"
              priority
            />
            {/* Overlay background for text contrast */}
            {/* <div className="absolute inset-0 bg-black/40" />

            <div className="relative z-10 text-white max-w-2xl">
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold">
                {category.name}
              </h1>
              {category.description && (
                <p className="mt-2 text-sm md:text-base text-gray-200 line-clamp-1 sm:line-clamp-2">
                  {category.description}
                </p>
              )}
            </div> */}
          </div>
        ) : (
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-secondary">
              {category.name}
            </h1>
            {category.description && (
              <p className="text-gray-500 mt-2">{category.description}</p>
            )}
          </div>
        )}
      </div>

      <ProductComp
        products={products}
        meta={meta}
        sortBy={sortBy}
        basePath={`/categories/${slug}`}
        category={category}
      />
      <QuestionsSection
        target={{ categoryId: category.id }}
        heading="Questions about this category"
      />
    </div>
  );
}
