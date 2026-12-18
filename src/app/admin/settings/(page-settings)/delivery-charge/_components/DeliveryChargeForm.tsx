/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { formatDeliveryEstimate } from "@/lib/deliveryEstimate";
import { useState } from "react";
import { Alert, Table, Button, Modal, Form, Input, InputNumber, Switch, Popconfirm } from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import {
  useDeliveryCharges,
  useCreateDeliveryCharge,
  useUpdateDeliveryCharge,
  useDeleteDeliveryCharge,
} from "@/hooks/useDeliveryCharge";

// Delivery charges are a list of named zones. A zone is priced EITHER by
//  - the weight-band tariff (opt-in): first 500 g = A, next 500 g = +B, then
//    +C for every additional started 1,000 g; OR
//  - the legacy model: a base charge up to baseWeight (kg) plus an additional
//    charge per additionalWeightUnit (kg) above it.
// Existing zones stay on the legacy model until an admin switches them on and
// enters real rates; nothing is pre-filled. The server validates everything
// again and is the only place the charge is computed.

const money = (v: unknown) => `৳${Number(v)}`;

export function describeTariff(record: any): string {
  if (!record.useWeightBands) {
    const base = `${money(record.charge)} (up to ${record.baseWeight ?? 1}kg)`;
    return Number(record.additionalCharge) > 0
      ? `${base}, then ${money(record.additionalCharge)} / ${record.additionalWeightUnit ?? 1}kg`
      : base;
  }
  return `≤500 g ${money(record.bandFirstCharge)} · 501–1000 g +${money(record.bandSecondCharge)} · each further 1000 g +${money(record.bandExtraCharge)}`;
}

const rateRule = [
  { required: true, message: "Enter a rate (0 for free)" },
  { type: "number" as const, min: 0, message: "Must be 0 or more" },
];
export function DeliveryChargeForm() {
  const { data, isLoading } = useDeliveryCharges({ page: 1, limit: 50 });
  const { mutate: createZone, isPending: isCreating } = useCreateDeliveryCharge();
  const { mutate: updateZone, isPending: isUpdating } = useUpdateDeliveryCharge();
  const { mutate: deleteZone } = useDeleteDeliveryCharge();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<any | null>(null);
  const [form] = Form.useForm();
  const useWeightBands = Form.useWatch("useWeightBands", form);

  const zones = data?.data?.data ?? data?.data ?? [];
  const activeInsideCount = zones.filter((z: any) => z.isActive && z.isDhaka).length;
  const activeOutsideCount = zones.filter((z: any) => z.isActive && !z.isDhaka).length;
  const duplicateAreaWarning = activeInsideCount > 1 || activeOutsideCount > 1;

  const openCreateModal = () => {
    setEditingZone(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const openEditModal = (zone: any) => {
    setEditingZone(zone);
    form.resetFields();
    form.setFieldsValue({
      ...zone,
      bandFirstCharge: zone.bandFirstCharge == null ? undefined : Number(zone.bandFirstCharge),
      bandSecondCharge: zone.bandSecondCharge == null ? undefined : Number(zone.bandSecondCharge),
      bandExtraCharge: zone.bandExtraCharge == null ? undefined : Number(zone.bandExtraCharge),
    });
    setIsModalOpen(true);
  };

  const handleSubmit = () => {
    form.validateFields().then((raw) => {
      // With bands on, `charge` is derived by the server from the first band;
      // legacy fields are left untouched so switching back loses nothing.
      const days = {
        // explicit null clears the estimate; the server checks min <= max
        minDeliveryDays: raw.minDeliveryDays ?? null,
        maxDeliveryDays: raw.maxDeliveryDays ?? null,
      };
      const values = raw.useWeightBands
        ? { ...raw, ...days, charge: undefined }
        : { ...raw, ...days, useWeightBands: false };
      if (editingZone) {
        updateZone(
          { id: editingZone.id, data: values },
          { onSuccess: () => setIsModalOpen(false) },
        );
      } else {
        createZone(values, { onSuccess: () => setIsModalOpen(false) });
      }
    });
  };

  const columns = [
    { title: "Zone Name", dataIndex: "zoneName", key: "zoneName" },
    {
      title: "Tariff",
      key: "tariff",
      render: (_: any, record: any) => describeTariff(record),
    },
    {
      title: "Delivery time",
      key: "deliveryTime",
      render: (_: any, record: any) => formatDeliveryEstimate(record) ?? "—",
    },
    {
      title: "Status",
      dataIndex: "isActive",
      key: "isActive",
      render: (isActive: boolean, record: any) => (
        <div className="flex flex-col gap-1">
          <span className={isActive ? "text-tertiary" : "text-text-muted"}>
            {isActive ? "Active" : "Inactive"}
          </span>
          <span className="text-xs text-primary">{record.isDhaka ? "Inside Dhaka" : "Outside Dhaka"}</span>
        </div>
      ),
    },
    {
      title: "Action",
      key: "action",
      render: (_: any, record: any) => (
        <div className="flex gap-2">
          <Button icon={<EditOutlined />} onClick={() => openEditModal(record)} />
          <Popconfirm title="Delete this zone?" onConfirm={() => deleteZone(record.id)}>
            <Button danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <div className="admin-card">
      <div className="flex justify-between items-center mb-4">
        <h2 className="admin-section-title">Delivery Zones</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
          Add Zone
        </Button>
      </div>

      <p className="mb-3 text-sm text-text-secondary">
        Checkout derives Inside Dhaka from the selected address and applies that area’s active charge. All other valid addresses use Outside Dhaka. Keep exactly one active charge in each area; edit its tariff here whenever rates change.
      </p>
      {duplicateAreaWarning && (
        <Alert
          className="mb-3"
          type="warning"
          showIcon
          title={`Duplicate active delivery areas: Inside Dhaka ${activeInsideCount}, Outside Dhaka ${activeOutsideCount}. Keep one active zone per area; deactivate extras to enable checkout.`}
        />
      )}

      <Table dataSource={zones} columns={columns} loading={isLoading} rowKey="id" pagination={{ pageSize: 10 }} />

      <Modal
        title={editingZone ? "Edit Delivery Zone" : "Add Delivery Zone"}
        open={isModalOpen}
        onOk={handleSubmit}
        onCancel={() => setIsModalOpen(false)}
        confirmLoading={isCreating || isUpdating}
      >
        <Form form={form} layout="vertical" className="mt-4" initialValues={{ isActive: true, isDhaka: false, useWeightBands: false, baseWeight: 1, additionalWeightUnit: 1, additionalCharge: 0 }}>
          <Form.Item name="zoneName" label="Zone Name" rules={[{ required: true }]}>
            <Input placeholder="e.g. Inside Dhaka" />
          </Form.Item>
          <Form.Item
            name="useWeightBands"
            label="Weight-band tariff"
            valuePropName="checked"
            extra="Off = legacy base + additional charge. On = the three rates below (all required)."
          >
            <Switch />
          </Form.Item>
          {useWeightBands ? (
            <>
              <Form.Item name="bandFirstCharge" label="First 500 g (৳)" rules={rateRule} extra="Charged for any order up to 500 g (also when weights are missing).">
                <InputNumber min={0} max={1000000} precision={2} className="w-full" />
              </Form.Item>
              <Form.Item name="bandSecondCharge" label="Next 500 g (৳)" rules={rateRule} extra="Added when the order is above 500 g, up to 1,000 g.">
                <InputNumber min={0} max={1000000} precision={2} className="w-full" />
              </Form.Item>
              <Form.Item name="bandExtraCharge" label="Each additional 1,000 g (৳)" rules={rateRule} extra="Added for every started 1,000 g above 1,000 g (1,001 g = 1 unit, 2,001 g = 2 units).">
                <InputNumber min={0} max={1000000} precision={2} className="w-full" />
              </Form.Item>
            </>
          ) : (
            <>
          <Form.Item name="charge" label="Base Charge (৳)" rules={[{ required: true }, { type: "number", min: 0 }]} extra="Charge for orders up to the base weight below.">
            <InputNumber min={0} className="w-full" />
          </Form.Item>
          <Form.Item name="baseWeight" label="Base Weight (KG)" rules={[{ required: true }]} extra="e.g. 1 = 'first 1 KG'">
            <InputNumber min={0.01} step={0.5} className="w-full" />
          </Form.Item>
          <Form.Item name="additionalWeightUnit" label="Additional Weight Unit (KG)" extra="e.g. 1 = billed per every additional 1 KG">
            <InputNumber min={0.01} step={0.5} className="w-full" />
          </Form.Item>
          <Form.Item name="additionalCharge" label="Additional Charge (৳)" extra="Charged per additional weight unit above the base weight. Leave 0 for a flat rate.">
            <InputNumber min={0} className="w-full" />
          </Form.Item>
            </>
          )}
          <Form.Item name="isActive" label="Active" valuePropName="checked">
            <Switch />
          </Form.Item>
          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="minDeliveryDays"
              label="Min delivery days"
              dependencies={["maxDeliveryDays"]}
              extra="Shown to customers choosing this zone. Leave both empty to hide the estimate."
              rules={[
                ({ getFieldValue }) => ({
                  validator(_, min) {
                    const max = getFieldValue("maxDeliveryDays");
                    const hasMin = min !== null && min !== undefined;
                    const hasMax = max !== null && max !== undefined;
                    if (hasMin !== hasMax) return Promise.reject(new Error("Set both min and max, or leave both empty"));
                    if (hasMin && max < min) return Promise.reject(new Error("Max cannot be lower than min"));
                    return Promise.resolve();
                  },
                }),
              ]}
            >
              <InputNumber min={0} max={365} precision={0} className="w-full" />
            </Form.Item>
            <Form.Item name="maxDeliveryDays" label="Max delivery days" dependencies={["minDeliveryDays"]}>
              <InputNumber min={0} max={365} precision={0} className="w-full" />
            </Form.Item>
          </div>
          <Form.Item
            name="isDhaka"
            label="Delivery Area Type"
            valuePropName="checked"
            extra="On = Inside Dhaka. Off = Outside Dhaka. Checkout derives this from Division, District and Thana/Upazila; only one active zone of each type can be used."
            tooltip="Also classifies delivery areas for customer delivery discounts."
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
