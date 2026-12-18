/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button, Form, Input, Switch } from "antd";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { Brand, BrandPayload } from "@/hooks/useBrands";
import { apiErrorMessage } from "@/lib/apiError";
import { usePermissions } from "@/hooks/usePermissions";
import { IMAGE_URL_RE, slugify } from "@/lib/slug";
import ImageUrlField from "../AttributeComp/ImageUrlField";
import SeoFields from "../EntityFields/SeoFields";
import SlugField from "../EntityFields/SlugField";

const text = (v: unknown, editing: boolean) => {
  const t = typeof v === "string" ? v.trim() : "";
  // On edit "" clears the stored value; on create omit it.
  return t ? t : editing ? "" : undefined;
};

export default function BrandForm({ brand }: { brand?: Brand }) {
  const [form] = Form.useForm();
  const router = useRouter();
  const qc = useQueryClient();
  const { hasPermission } = usePermissions();
  const canSave = hasPermission(brand ? "brands.update" : "brands.create");

  const nameValue: string | undefined = Form.useWatch("name", form);
  const slugValue: string | undefined = Form.useWatch("slug", form);
  // On create the slug follows the name until the admin types their own.
  const slugTouched = useRef(false);

  useEffect(() => {
    if (!brand && !slugTouched.current) form.setFieldValue("slug", slugify(nameValue ?? ""));
  }, [brand, nameValue, form]);

  useEffect(() => {
    if (brand) {
      form.setFieldsValue({
        name: brand.name,
        slug: brand.slug,
        description: brand.description ?? undefined,
        logo: brand.logo ?? undefined,
        isActive: brand.isActive,
        seoTitle: brand.seoTitle ?? undefined,
        seoDescription: brand.seoDescription ?? undefined,
        seoKeywords: brand.seoKeywords ?? [],
        seoImage: brand.seoImage ?? undefined,
        canonicalUrl: brand.canonicalUrl ?? undefined,
      });
    }
  }, [brand, form]);

  const { mutate: save, isPending } = useMutation({
    mutationFn: async (payload: BrandPayload) =>
      brand
        ? (await clientApi.patch(endpoints.brands.update(brand.id), payload)).data
        : (await clientApi.post(endpoints.brands.create, payload)).data,
    onSuccess: (res: any) => {
      qc.invalidateQueries({ queryKey: ["brands"] });
      qc.invalidateQueries({ queryKey: ["shop-catalog-options"] });
      toast.success(brand ? "Brand updated" : "Brand created");
      const created = res?.data ?? res;
      if (!brand && created?.id) router.push(`/admin/products/brands/${created.id}`);
    },
    onError: (e: any) => {
      const msg = apiErrorMessage(e, "Failed to save brand");
      // Put the conflict next to the field that caused it.
      if (/slug/i.test(msg)) form.setFields([{ name: "slug", errors: [msg] }]);
      else if (/name/i.test(msg) && e?.response?.status === 409) form.setFields([{ name: "name", errors: [msg] }]);
      toast.error(msg);
    },
  });

  const onFinish = (v: any) => {
    if (isPending) return; // Enter key + button can both fire; never double-submit
    const editing = !!brand;
    const slug = typeof v.slug === "string" ? v.slug.trim() : "";
    save({
      name: String(v.name).trim(),
      ...(slug ? { slug } : {}),
      description: text(v.description, editing),
      logo: text(v.logo, editing),
      isActive: v.isActive ?? true,
      seoTitle: text(v.seoTitle, editing),
      seoDescription: text(v.seoDescription, editing),
      seoKeywords: Array.isArray(v.seoKeywords) ? v.seoKeywords : [],
      seoImage: text(v.seoImage, editing),
      canonicalUrl: text(v.canonicalUrl, editing),
    });
  };

  return (
    <Form
      form={form}
      layout="vertical"
      disabled={!canSave}
      initialValues={{ isActive: true, seoKeywords: [] }}
      onFinish={onFinish}
      className="space-y-1"
    >
      <div className="grid grid-cols-1 gap-x-4 md:grid-cols-2">
        <div>
          <Form.Item name="name" label="Brand name" rules={[{ required: true, whitespace: true, message: "Enter a name" }]}>
            <Input maxLength={120} />
          </Form.Item>
          <SlugField
            publicPrefix="/brands/"
            savedSlug={brand?.slug}
            currentSlug={slugValue}
            onUserEdit={() => {
              slugTouched.current = true;
            }}
          />
        </div>
        <Form.Item
          name="logo"
          label="Logo"
          rules={[{ pattern: IMAGE_URL_RE, message: "Use an https:// image URL or upload one" }]}
        >
          <ImageUrlField folder="brands" spec="brandLogo" label="Brand logo" />
        </Form.Item>
      </div>
      <Form.Item name="description" label="Description">
        <Input.TextArea rows={3} maxLength={1000} showCount />
      </Form.Item>
      <Form.Item
        name="isActive"
        label="Active"
        valuePropName="checked"
        extra="Inactive brands disappear from the storefront and its filters. Products keep their brand."
      >
        <Switch />
      </Form.Item>
      <SeoFields imageFolder="brands" />
      <div className="flex gap-3 pt-3">
        {canSave && (
          <Button type="primary" htmlType="submit" loading={isPending}>
            {brand ? "Save changes" : "Create brand"}
          </Button>
        )}
        <Button onClick={() => router.push("/admin/products/brands")}>Back to brands</Button>
      </div>
    </Form>
  );
}
