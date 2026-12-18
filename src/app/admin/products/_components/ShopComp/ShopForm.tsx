/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button, Form, Input, InputNumber, Switch } from "antd";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { ShopDetail } from "@/hooks/useShopEcosystem";
import { StorePayload } from "@/hooks/useStores";
import { apiErrorMessage } from "@/lib/apiError";
import { IMAGE_URL_RE, slugify } from "@/lib/slug";
import { usePermissions } from "@/hooks/usePermissions";
import ImageUrlField from "../AttributeComp/ImageUrlField";
import SeoFields from "../EntityFields/SeoFields";
import SlugField from "../EntityFields/SlugField";

// Create / edit a Shop's identity: name, editable URL slug, description,
// logo / cover / banner (uploaded through the Media Center pipeline), contact
// details, SEO and visibility.
export default function ShopForm({ shop }: { shop?: ShopDetail }) {
  const [form] = Form.useForm();
  const router = useRouter();
  const qc = useQueryClient();
  const { hasPermission } = usePermissions();
  const canSave = hasPermission(shop ? "stores.update" : "stores.create");

  const nameValue: string | undefined = Form.useWatch("name", form);
  const slugValue: string | undefined = Form.useWatch("slug", form);
  // On create the slug follows the name until the admin types their own.
  const slugTouched = useRef(false);
  useEffect(() => {
    if (!shop && !slugTouched.current) form.setFieldValue("slug", slugify(nameValue ?? ""));
  }, [shop, nameValue, form]);

  useEffect(() => {
    if (shop) {
      form.setFieldsValue({
        name: shop.name,
        slug: shop.slug,
        description: shop.description ?? undefined,
        logo: shop.logo ?? undefined,
        coverImage: shop.coverImage ?? undefined,
        bannerImage: shop.bannerImage ?? undefined,
        email: shop.email ?? undefined,
        phone: shop.phone ?? undefined,
        address: shop.address ?? undefined,
        seoTitle: shop.seoTitle ?? undefined,
        seoDescription: shop.seoDescription ?? undefined,
        seoKeywords: shop.seoKeywords ?? [],
        seoImage: shop.seoImage ?? undefined,
        canonicalUrl: shop.canonicalUrl ?? undefined,
        sortOrder: shop.sortOrder,
        isActive: shop.isActive,
      });
    }
  }, [shop, form]);

  const { mutate: save, isPending } = useMutation({
    mutationFn: async (payload: StorePayload) =>
      shop
        ? (await clientApi.patch(endpoints.stores.update(shop.id), payload)).data
        : (await clientApi.post(endpoints.stores.create, payload)).data,
    onSuccess: (res: any) => {
      qc.invalidateQueries({ queryKey: ["stores"] });
      qc.invalidateQueries({ queryKey: ["shop-catalog-options"] });
      toast.success(shop ? "Shop updated" : "Shop created");
      const created = res?.data ?? res;
      if (!shop && created?.id) router.push(`/admin/products/stores/${created.id}`);
    },
    onError: (e: any) => {
      const msg = apiErrorMessage(e, "Failed to save shop");
      // Put the conflict next to the field that caused it.
      if (/slug/i.test(msg)) form.setFields([{ name: "slug", errors: [msg] }]);
      else if (/name/i.test(msg) && e?.response?.status === 409) form.setFields([{ name: "name", errors: [msg] }]);
      toast.error(msg);
    },
  });

  const onFinish = (v: any) => {
    if (isPending) return; // Enter key + button can both fire; never double-submit
    // On edit, send "" for cleared optional fields so the backend nulls them.
    const opt = (x: unknown) => (typeof x === "string" && x.trim() ? x.trim() : shop ? "" : undefined);
    const slug = typeof v.slug === "string" ? v.slug.trim() : "";
    save({
      name: String(v.name).trim(),
      ...(slug ? { slug } : {}),
      description: opt(v.description),
      logo: opt(v.logo),
      coverImage: opt(v.coverImage),
      bannerImage: opt(v.bannerImage),
      email: opt(v.email),
      phone: opt(v.phone),
      address: opt(v.address),
      seoTitle: opt(v.seoTitle),
      seoDescription: opt(v.seoDescription),
      seoKeywords: Array.isArray(v.seoKeywords) ? v.seoKeywords : [],
      seoImage: opt(v.seoImage),
      canonicalUrl: opt(v.canonicalUrl),
      sortOrder: v.sortOrder ?? 0,
      isActive: v.isActive ?? true,
    });
  };

  const card = "rounded-xl border border-border-subtle bg-white p-5";
  const h = "mb-3 text-sm font-semibold text-text-secondary";

  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={onFinish}
      initialValues={{ isActive: true, sortOrder: 0, seoKeywords: [] }}
      className="space-y-5"
      disabled={!canSave}
    >
      <section className={card}>
        <h3 className={h}>Shop identity</h3>
        <div className="grid grid-cols-1 gap-x-4 md:grid-cols-2">
          <div>
            <Form.Item name="name" label="Shop name" rules={[{ required: true, whitespace: true, message: "Enter a name" }]}>
              <Input maxLength={120} placeholder="e.g. Moto House" />
            </Form.Item>
            <SlugField
              publicPrefix="/shops/"
              savedSlug={shop?.slug}
              currentSlug={slugValue}
              onUserEdit={() => {
                slugTouched.current = true;
              }}
            />
          </div>
          <Form.Item name="sortOrder" label="Display order" tooltip="Lower numbers are listed first on the storefront.">
            <InputNumber className="w-full" precision={0} />
          </Form.Item>
        </div>
        <Form.Item name="description" label="Description">
          <Input.TextArea rows={3} maxLength={1000} showCount />
        </Form.Item>
        <div className="grid grid-cols-1 gap-x-4 md:grid-cols-3">
          <Form.Item name="logo" label="Logo" rules={[{ pattern: IMAGE_URL_RE, message: "Use an https:// image URL or upload one" }]}>
            <ImageUrlField folder="shops" spec="shopLogo" label="Shop logo" />
          </Form.Item>
          <Form.Item name="coverImage" label="Cover image" tooltip="Shown on the shops list card." rules={[{ pattern: IMAGE_URL_RE, message: "Use an https:// image URL or upload one" }]}>
            <ImageUrlField folder="shops" spec="shopCover" label="Shop cover" />
          </Form.Item>
          <Form.Item name="bannerImage" label="Banner image" tooltip="Wide hero image on the shop page." rules={[{ pattern: IMAGE_URL_RE, message: "Use an https:// image URL or upload one" }]}>
            <ImageUrlField folder="shops" spec="shopBanner" label="Shop banner" />
          </Form.Item>
        </div>
      </section>

      <section className={card}>
        <h3 className={h}>Contact</h3>
        <div className="grid grid-cols-1 gap-x-4 md:grid-cols-3">
          <Form.Item name="email" label="Email" rules={[{ type: "email", message: "Enter a valid email" }]}>
            <Input />
          </Form.Item>
          <Form.Item name="phone" label="Phone">
            <Input maxLength={40} />
          </Form.Item>
          <Form.Item name="address" label="Address">
            <Input maxLength={300} />
          </Form.Item>
        </div>
      </section>

      <section className={card}>
        <h3 className={h}>Visibility</h3>
        <Form.Item
          name="isActive"
          label="Public"
          valuePropName="checked"
          extra="Hidden shops disappear from the storefront (their products stay in the catalog)."
          className="!mb-0"
        >
          <Switch />
        </Form.Item>
      </section>

      <section className={card}>
        <SeoFields imageFolder="shops" />
      </section>

      <div className="flex gap-3">
        {canSave && (
          <Button type="primary" htmlType="submit" loading={isPending}>
            {shop ? "Save changes" : "Create shop"}
          </Button>
        )}
        <Button onClick={() => router.push("/admin/products/stores")}>Back to shops</Button>
      </div>
    </Form>
  );
}
