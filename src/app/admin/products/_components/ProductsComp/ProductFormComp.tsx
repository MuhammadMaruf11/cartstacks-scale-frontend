/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, FormProvider } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { allVariationPriceIssues } from "@/lib/wholePrice";

import ProductForm from "./ProductForm";
import { ProductFormValues } from "./types";
import { productSchema } from "./ProductSchema";
import {
  useCreateProduct,
  useProductDetail,
  useUpdateProduct,
} from "@/hooks/useProducts";
import { useAttributeCatalog } from "@/hooks/useAttributes";
import {
  AttributeDef,
  SelectedAttribute,
  VariationValue,
  isEmptySpecValue,
  isOptionType,
  validateSelection,
  valueFromCustom,
} from "@/lib/attributeEngine";
import { AttributeCatalogProvider } from "./attributes/AttributeCatalogContext";
import { rowStatuses } from "./variations/VariationTable";
import FormAndTableLoader from "@/app/admin/_components/ui/GlobalLoader";
import FormError from "@/app/admin/_components/ui/FormError";

interface ProductFormCompProps {
  slug?: string;
}

export default function ProductFormComp({ slug }: ProductFormCompProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState("1");

  const {
    data: productDetailResponse,
    isLoading,
    error,
  } = useProductDetail(slug as string, { enabled: !!slug });

  const productData =
    productDetailResponse?.data?.data || productDetailResponse?.data;

  // DYNAMIC ATTRIBUTE ENGINE — the product's own attribute definitions (kept
  // even when an attribute was later deactivated) + the active catalog.
  const embeddedDefs: AttributeDef[] = useMemo(
    () =>
      Array.isArray(productData?.attributes)
        ? productData.attributes.map((pa: any) => pa.attribute).filter(Boolean)
        : [],
    [productData],
  );
  const {
    data: catalogRes,
    isLoading: catalogLoading,
    isError: catalogError,
    refetch: refetchCatalog,
  } = useAttributeCatalog(embeddedDefs.map((d) => d.id));
  const catalogList: AttributeDef[] = useMemo(() => {
    const fromApi: AttributeDef[] = catalogRes?.data?.data ?? catalogRes?.data ?? [];
    const ids = new Set(fromApi.map((d) => d.id));
    return [...fromApi, ...embeddedDefs.filter((d) => !ids.has(d.id))];
  }, [catalogRes, embeddedDefs]);
  const defsMap = useMemo(() => new Map(catalogList.map((d) => [d.id, d])), [catalogList]);

  const methods = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema) as any,
    defaultValues: {
      name: "",
      slug: "",
      hasWarranty: false,
      isActive: true,
      isPublished: true,
      isNew: false,
      isFeatured: false,
      isBestSelling: false,
      storeIds: [],
      attributes: [],
      variations: [],
      gallery: [],
      seo: {
        metaTags: [],
      },
    },
  });

  const { reset } = methods;

  useEffect(() => {
    if (productData) {
      // Safe array parsing for variations
      const mappedVariations = Array.isArray(productData.variations)
        ? productData.variations.map((v: any) => ({
            id: v.id,
            sku: v.sku || "",
            price: Number(v.price || 0),
            purchasePrice:
              v.purchasePrice !== undefined && v.purchasePrice !== null
                ? Number(v.purchasePrice)
                : undefined,
            salePrice: v.salePrice !== null && v.salePrice !== undefined && v.salePrice !== "" ? Number(v.salePrice) : undefined,
            discountType: v.discountType || "NONE",
            discountValue: v.discountValue ? Number(v.discountValue) : 0,
            stock: Number(v.stock || 0),
            weight: v.weight ? Number(v.weight) : undefined,
            // Rebuild each variation's editable attribute values.
            attributeValues: (Array.isArray(v.attributeValues) ? v.attributeValues : []).map(
              (av: any) => {
                const def = embeddedDefs.find((d) => d.id === av.attributeId);
                return {
                  attributeId: av.attributeId,
                  optionId: av.optionId || undefined,
                  value:
                    !av.optionId && def ? valueFromCustom(def, av.customValue) : undefined,
                };
              },
            ),
            image: v.image || undefined,
          }))
        : [];

      // Safe array parsing for storeIds
      const resolvedStoreIds = Array.isArray(productData.storeIds)
        ? productData.storeIds
        : Array.isArray(productData.stores)
          ? productData.stores
              .map((ps: any) => ps.store?.id || ps.storeId)
              .filter(Boolean)
          : [];

      // Safe array parsing for gallery
      const resolvedGallery = Array.isArray(productData.gallery)
        ? productData.gallery
        : [];

      // Safe array parsing for metaTags
      const resolvedMetaTags = Array.isArray(productData.metaTags)
        ? productData.metaTags
        : Array.isArray(productData?.seo?.metaTags)
          ? productData.seo.metaTags
          : [];

      // Selected attributes (+ specification values) for the product.
      const mappedAttributes = Array.isArray(productData.attributes)
        ? productData.attributes.map((pa: any) => ({
            attributeId: pa.attributeId,
            optionIds: Array.isArray(pa.optionIds) ? pa.optionIds : [],
            value: pa.value ?? undefined,
          }))
        : [];

      reset({
        name: productData.name || "",
        slug: productData.slug || "",
        sku: productData.sku || "",
        categoryId: productData.categoryId || undefined,
        sizeChartId: productData.sizeChartId || undefined,
        brandId: productData.brandId || productData.brand?.id || undefined,
        storeIds: resolvedStoreIds,
        shortDescription: productData.shortDescription || "",
        longDescription: productData.longDescription || "",
        videoUrl: productData.videoUrl || "",
        isActive: productData.isActive ?? true,
        isPublished: productData.isPublished ?? true,
        isNew: productData.isNew ?? false,
        isFeatured: productData.isFeatured ?? false,
        isBestSelling: productData.isBestSelling ?? false,
        hasWarranty: productData.hasWarranty ?? false,
        warrantyMonths: productData.warrantyMonths || undefined,
        thumbnail: productData.thumbnail || "",
        gallery: resolvedGallery,
        attributes: mappedAttributes,
        variations: mappedVariations,
        seo: {
          metaTitle:
            productData?.metaTitle || productData?.seo?.metaTitle || "",
          metaDescription:
            productData?.metaDescription ||
            productData?.seo?.metaDescription ||
            "",
          metaTags: resolvedMetaTags,
          // saved URL string; ImageDropzone previews it
          metaImage: productData?.metaImage || undefined,
          canonicalUrl: productData?.canonicalUrl || "",
        },
      });
    }
  }, [productData, reset, embeddedDefs]);

  const createProductMutation = useCreateProduct();
  const updateProductMutation = useUpdateProduct();

  const extractFile = (item: any): File | null => {
    if (!item) return null;
    if (item instanceof File) return item;
    if (item.originFileObj instanceof File) return item.originFileObj;
    return null;
  };

  // Client-side guard for the attribute/variation configuration. The backend
  // re-validates everything; this just gives immediate, located feedback.
  const checkAttributeConfig = (data: ProductFormValues): boolean => {
    if (catalogLoading || catalogError) {
      toast.error("Attributes are still loading — try again in a moment.");
      return false;
    }
    const selected = (data.attributes ?? []) as SelectedAttribute[];
    const unknown = selected.find((s) => !defsMap.has(s.attributeId));
    if (unknown) {
      toast.error("A selected attribute is no longer available. Remove it in the Attributes tab.");
      setActiveTab("2");
      return false;
    }
    const specErrors = validateSelection(selected, defsMap);
    const firstSpec = Object.entries(specErrors)[0];
    if (firstSpec) {
      toast.error(`${defsMap.get(firstSpec[0])?.name ?? "Attribute"}: ${firstSpec[1]}`);
      setActiveTab("2");
      return false;
    }
    const variationDefs = selected
      .map((s) => defsMap.get(s.attributeId))
      .filter((d): d is AttributeDef => !!d && d.usage === "VARIATION");
    const variations = (data.variations ?? []) as any[];
    if (variationDefs.length === 0 && variations.length > 1) {
      toast.error("Without a variation attribute only one variation is allowed.");
      setActiveTab("3");
      return false;
    }
    const statuses = rowStatuses(variations, variationDefs);
    const bad = statuses.findIndex((st) => st !== "ok");
    if (bad !== -1) {
      toast.error(
        `Variation #${bad + 1} is ${statuses[bad] === "duplicate" ? "a duplicate combination" : "missing attribute values"}.`,
      );
      setActiveTab("3");
      return false;
    }
    return true;
  };

  // MP07: prices are whole numbers. Shown up front (and located on the Variations tab) instead of failing at the server.
  const checkWholePrices = (variations: unknown): boolean => {
    const issues = allVariationPriceIssues(variations as any[]);
    if (issues.length === 0) return true;
    toast.error(issues.length > 1 ? `${issues[0]} (+${issues.length - 1} more)` : issues[0]);
    setActiveTab("3");
    return false;
  };

  // the schema also rejects decimals; without this a failure on the (possibly hidden) Variations tab would be silent
  const onInvalid = () => {
    checkWholePrices(methods.getValues("variations"));
  };

  const onSubmit = async (data: ProductFormValues) => {
    if (!checkWholePrices(data.variations)) return;
    if (!checkAttributeConfig(data)) return;
    let requestSent = false;
    try {
      setSubmitting(true);
      const formData = new FormData();

      formData.append("name", data.name || "");
      formData.append("slug", data.slug || "");
      if (data.sku) formData.append("sku", data.sku);
      // ONE category node at any depth. Editing: an empty value clears it.
      if (data.categoryId) formData.append("categoryId", data.categoryId);
      else if (slug) formData.append("categoryId", "");
      if (data.sizeChartId) formData.append("sizeChartId", data.sizeChartId);
      if (data.brandId) formData.append("brandId", data.brandId);

      (data.storeIds || []).forEach((storeId) => {
        formData.append("storeIds", storeId);
      });
      // Editing with every shop removed: an omitted field now means "leave the
      // shops untouched" on the backend, so clearing must be explicit (a single
      // empty field is normalised to [] by the backend).
      if (slug && (data.storeIds || []).length === 0) {
        formData.append("storeIds", "");
      }
      if (data.longDescription)
        formData.append("longDescription", data.longDescription);
      if (data.shortDescription)
        formData.append("shortDescription", data.shortDescription);
      // Editing: an empty value clears the saved video (stored as NULL).
      if (data.videoUrl?.trim()) formData.append("videoUrl", data.videoUrl.trim());
      else if (slug) formData.append("videoUrl", "");
      if (data.warrantyMonths)
        formData.append("warrantyMonths", String(data.warrantyMonths));

      formData.append("isActive", String(data.isActive ?? true));
      formData.append("isPublished", String(data.isPublished ?? true));
      formData.append("isFeatured", String(data.isFeatured ?? false));
      formData.append("isNew", String(data.isNew ?? false));
      formData.append("isBestSelling", String(data.isBestSelling ?? false));
      formData.append("hasWarranty", String(data.hasWarranty ?? false));

      const thumbFile = Array.isArray(data.thumbnail)
        ? extractFile(data.thumbnail[0])
        : extractFile(data.thumbnail);

      // THUMBNAIL (optional): new file → upload; kept existing URL → re-sent;
      // editing a product that HAD a thumbnail and the admin removed it → an
      // empty value, which the backend stores as an explicit clear (null). The
      // storefront and SEO then fall back to the first gallery image.
      const thumbValue = Array.isArray(data.thumbnail) ? data.thumbnail[0] : data.thumbnail;
      const keptThumbUrl = typeof thumbValue === "string" ? thumbValue : thumbValue?.url;
      if (thumbFile) {
        formData.append("thumbnail", thumbFile);
      } else if (typeof data.thumbnail === "string" && data.thumbnail) {
        formData.append("thumbnail", data.thumbnail);
      } else if (!keptThumbUrl && slug && productData?.thumbnail) {
        formData.append("thumbnail", "");
      }

      // GALLERY: new files go in the `gallery` field; `galleryOrder` lists the
      // FINAL order (existing URLs + the nth uploaded file) so drag-and-drop
      // order, kept images and new uploads are saved together.
      {
        const order: ({ u: string } | { f: number })[] = [];
        let fileIndex = 0;
        (Array.isArray(data.gallery) ? data.gallery : []).forEach((item: any) => {
          const file = extractFile(item);
          if (file) {
            formData.append("gallery", file);
            order.push({ f: fileIndex++ });
          } else {
            const url = typeof item === "string" ? item : item?.url;
            if (url) order.push({ u: url });
          }
        });
        formData.append("galleryOrder", JSON.stringify(order));
      }

      // SEO: always send the text fields (blank = clear). A new meta image is
      // uploaded as the `metaImage` file; an existing one is re-sent as its
      // URL; removing it sends "" (clears).
      {
        const seo = data.seo ?? { metaTitle: "", metaDescription: "", metaTags: [] };
        formData.append("seo[metaTitle]", seo.metaTitle ?? "");
        formData.append("seo[metaDescription]", seo.metaDescription ?? "");
        // always sent: blank clears the override
        formData.append("seo[canonicalUrl]", (seo.canonicalUrl ?? "").trim());
        (seo.metaTags ?? []).forEach((tag: string) => formData.append("seo[metaTags]", tag));

        const metaFile = extractFile(seo.metaImage);
        if (metaFile) {
          formData.append("metaImage", metaFile);
        } else if (typeof seo.metaImage === "string" && seo.metaImage) {
          formData.append("metaImage", seo.metaImage);
        } else if (seo.metaImage?.url) {
          formData.append("metaImage", seo.metaImage.url);
        } else if (slug) {
          formData.append("metaImage", ""); // editing + removed → clear
        }
      }

      // DYNAMIC ATTRIBUTE ENGINE — always send the attribute selection so the
      // server keeps it in sync (an empty list detaches everything).
      const selectedAttrs = (data.attributes ?? []) as SelectedAttribute[];
      const variationDefs = selectedAttrs
        .map((sel) => defsMap.get(sel.attributeId))
        .filter((d): d is AttributeDef => !!d && d.usage === "VARIATION");
      const attributesPayload = selectedAttrs.map((sel, order) => {
        const def = defsMap.get(sel.attributeId)!;
        if (def.usage === "VARIATION") return { attributeId: def.id, sortOrder: order };
        if (isOptionType(def.inputType)) {
          return { attributeId: def.id, sortOrder: order, optionIds: sel.optionIds ?? [] };
        }
        return {
          attributeId: def.id,
          sortOrder: order,
          value: isEmptySpecValue(sel.value) && def.inputType !== "CHECKBOX" ? undefined : sel.value,
        };
      });
      formData.append("attributes", JSON.stringify(attributesPayload));

      const variationImageIndexes: number[] = [];
      if (data.variations && data.variations.length > 0) {
        const cleanVariations = data.variations.map((v: any, index: number) => {
          const file = extractFile(v.imageFile || v.image);

          if (file) {
            formData.append("variationImages", file);
            variationImageIndexes.push(index);
          }

          return {
            id: v.id || undefined,
            sku: v.sku || "",
            price: Number(v.price),
            purchasePrice:
              v.purchasePrice !== undefined &&
              v.purchasePrice !== null &&
              v.purchasePrice !== ""
                ? Number(v.purchasePrice)
                : undefined,
            salePrice: v.salePrice !== null && v.salePrice !== undefined && v.salePrice !== "" ? Number(v.salePrice) : undefined,
            discountType: v.discountType || "NONE",
            discountValue: v.discountValue ? Number(v.discountValue) : 0,
            // MINI PHASE 00B: manual final price (null = the server calculates it)
            finalPriceOverride:
              v.finalPriceOverride !== null && v.finalPriceOverride !== undefined ? Number(v.finalPriceOverride) : null,
            stock: Number(v.stock ?? 0),
            weight: v.weight ? Number(v.weight) : undefined,
            attributeValues: variationDefs.map((def) => {
              const val = (v.attributeValues as VariationValue[] | undefined)?.find(
                (x) => x.attributeId === def.id,
              );
              return isOptionType(def.inputType)
                ? { attributeId: def.id, optionId: val?.optionId }
                : { attributeId: def.id, value: val?.value };
            }),
            image: typeof v.image === "string" ? v.image : undefined,
          };
        });

        formData.append("variations", JSON.stringify(cleanVariations));
        if (variationImageIndexes.length > 0) {
          formData.append(
            "variationImageIndexes",
            JSON.stringify(variationImageIndexes),
          );
        }
      }

      // From here on the mutation hooks own the success / failure toasts.
      requestSent = true;
      if (slug) {
        await updateProductMutation.mutateAsync({ slug, formData });
      } else {
        await createProductMutation.mutateAsync(formData);
      }

      router.push("/admin/products/list");
    } catch (err: any) {
      // API / network failures were already toasted by the mutation hook: no second toast.
      if (!requestSent) {
        toast.error(err?.message || "Something went wrong while submitting");
      }
      console.error("Submission Error:", err);
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading) return <FormAndTableLoader type="form" />;
  if (error) return <FormError />;

  return (
    <AttributeCatalogProvider
      list={catalogList}
      isLoading={catalogLoading}
      isError={catalogError}
      refetch={() => refetchCatalog()}
      productId={productData?.id}
    >
      <FormProvider {...methods}>
        <form
          onSubmit={methods.handleSubmit(onSubmit, onInvalid)}
          className="space-y-6 pb-12"
        >
          <ProductForm
            submitting={submitting}
            isEdit={!!slug}
            productId={productData?.id}
            activeTab={activeTab}
            onTabChange={setActiveTab}
          />
        </form>
      </FormProvider>
    </AttributeCatalogProvider>
  );
}
