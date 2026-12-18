/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState } from "react";
import { Form, Input, Button, Switch, DatePicker } from "antd";
import { useRouter } from "next/navigation";
import dayjs, { Dayjs } from "dayjs";
import { useCreatePopupModal, useUpdatePopupModal } from "@/hooks/usePopupModal";
import ImageUploadField from "@/components/ui/image-uploader/ImageUploadField";

interface Props {
  initialValues?: any;
  isEditMode?: boolean;
  popupId?: string;
}

// One reusable Cloudinary-backed image upload field, same shared
// /media/upload endpoint the Products/Size-Chart/Banner/Basic-Information
// uploads already use — the popup image no longer accepts a manually
// typed URL.
function PopupImageField({ value, onChange }: { value?: string; onChange?: (v: string) => void }) {
  return (
    <ImageUploadField
      value={value}
      onChange={(v) => onChange?.(v ?? "")}
      folder="popup"
      spec="popup"
      label="Popup image"
      emptyValue=""
    />
  );
}

function toDateRange(startsAt?: string, endsAt?: string): [Dayjs | null, Dayjs | null] | undefined {
  if (!startsAt && !endsAt) return undefined;
  // Populate whichever side actually has a saved value rather than
  // requiring both — the previous implementation only ever set the field
  // when *both* startsAt and endsAt were present, so a popup saved with
  // just one side (the schema/DTO allow either independently) would show
  // as a completely empty date range when reopened for editing, looking
  // exactly like the dates had been "reset".
  return [startsAt ? dayjs(startsAt) : null, endsAt ? dayjs(endsAt) : null];
}

// Note: the schema stores title/image/content/isActive/startsAt/endsAt for a
// popup — there's no separate buttonText/buttonUrl field, so those were
// dropped from the previous mock form rather than faked.
export default function PopupModalForm({ initialValues, isEditMode = false, popupId }: Props) {
  const [form] = Form.useForm();
  const router = useRouter();
  const { mutate: createPopup, isPending: isCreating } = useCreatePopupModal();
  const { mutate: updatePopup, isPending: isUpdating } = useUpdatePopupModal();

  // Computed directly from props rather than pushed in via a `useEffect` +
  // `form.setFieldsValue()` after mount — the parent page (see
  // [id]/page.tsx) already waits for the popup to finish loading before
  // rendering this form at all, so `initialValues` is already the real
  // saved data by the time this component's very first render happens.
  // Handing it to antd's Form as `initialValues` directly (like
  // BasicInformationForm/HeaderSetupComp) means the fields are correct
  // from the first paint, with no separate effect that could re-fire (and
  // silently overwrite in-progress edits) on an unrelated re-render.
  const computedInitialValues = {
    title: initialValues?.title,
    content: initialValues?.content,
    image: initialValues?.image,
    link: initialValues?.link,
    isActive: initialValues ? initialValues.isActive : true,
    dateRange: toDateRange(initialValues?.startsAt, initialValues?.endsAt),
  };

  const handleFinish = (values: any) => {
    const payload = {
      title: values.title,
      content: values.content,
      image: values.image,
      link: values.link,
      isActive: values.isActive,
      startsAt: values.dateRange?.[0] ? values.dateRange[0].toISOString() : undefined,
      endsAt: values.dateRange?.[1] ? values.dateRange[1].toISOString() : undefined,
    };

    if (isEditMode && popupId) {
      updatePopup({ id: popupId, data: payload }, { onSuccess: () => router.push("/admin/settings/popup-modal") });
    } else {
      createPopup(payload, { onSuccess: () => router.push("/admin/settings/popup-modal") });
    }
  };

  return (
    <div className="admin-card mx-auto">

      <Form form={form} layout="vertical" initialValues={computedInitialValues} onFinish={handleFinish} className="space-y-4">
        <Form.Item label="Title" name="title">
          <Input placeholder="e.g. Welcome Offer" className="py-2 rounded-lg" />
        </Form.Item>

        <Form.Item label="Content / Description" name="content">
          <Input.TextArea rows={3} placeholder="Popup message..." />
        </Form.Item>

        <Form.Item label="Popup Image" name="image">
          <PopupImageField />
        </Form.Item>

        <Form.Item label="Button Link (CTA, optional)" name="link">
          <Input placeholder="/products?category=summer" className="py-2 rounded-lg" />
        </Form.Item>

        <Form.Item
          label="Show Between"
          name="dateRange"
          extra="Leave empty for no date restriction — Active alone then controls visibility."
          rules={[
            {
              validator: (_, value) => {
                if (!value || (!value[0] && !value[1])) return Promise.resolve();
                const [start, end] = value as [Dayjs | null, Dayjs | null];
                const today = dayjs().startOf("day");
                if (end && end.isBefore(today, "day")) {
                  return Promise.reject(new Error("End date cannot be earlier than today"));
                }
                if (start && end && end.isBefore(start)) {
                  return Promise.reject(new Error("End date cannot be earlier than the start date"));
                }
                return Promise.resolve();
              },
            },
          ]}
        >
          <DatePicker.RangePicker
            showTime
            className="w-full py-2 rounded-lg"
            allowEmpty={[true, true]}
            disabledDate={(current) => !!current && current.isBefore(dayjs().startOf("day"))}
          />
        </Form.Item>

        <Form.Item label="Active" name="isActive" valuePropName="checked">
          <Switch />
        </Form.Item>

        <div className="flex justify-end gap-3 pt-4 border-t border-border-subtle">
          <Button onClick={() => router.back()}>Cancel</Button>
          <Button
            type="primary"
            htmlType="submit"
            loading={isCreating || isUpdating}
            className="bg-primary hover:bg-primary/90"
          >
            {isEditMode ? "Update" : "Save"}
          </Button>
        </div>
      </Form>
    </div>
  );
}
