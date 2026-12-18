/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import { Table, Button, Modal, Form, Input, InputNumber, Select, Switch, Popconfirm, Tag } from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import {
  useDeliveryChargeRules,
  useCreateDeliveryChargeRule,
  useUpdateDeliveryChargeRule,
  useDeleteDeliveryChargeRule,
} from "@/hooks/useDeliveryCharge";
import { useDeliveryCharges } from "@/hooks/useDeliveryCharge";

// Currently-supported condition/action types (see applyDeliveryChargeRules
// in delivery-charge.util.ts on the backend, the single source of truth
// for what's actually evaluated — this list must stay in sync with that).
// Adding a new type is: one entry here, one small param field below, and
// one new `case` in each of ruleMatches()/applyAction() on the backend.
const CONDITION_TYPES = [
  { value: "MIN_ORDER_AMOUNT", label: "Minimum Order Amount" },
  { value: "ZONE", label: "Specific Delivery Zone" },
  { value: "MIN_QUANTITY", label: "Minimum Item Quantity" },
];

const ACTION_TYPES = [
  { value: "FREE_DELIVERY", label: "Free Delivery" },
  { value: "FLAT_DISCOUNT", label: "Flat Discount (৳)" },
  { value: "PERCENTAGE_DISCOUNT", label: "Percentage Discount (%)" },
  { value: "FLAT_OVERRIDE", label: "Override Charge To (৳)" },
];

export default function DeliveryChargeRulesForm() {
  const { data, isLoading } = useDeliveryChargeRules();
  const { data: zonesRes } = useDeliveryCharges({ page: 1, limit: 100 });
  const { mutate: createRule, isPending: isCreating } = useCreateDeliveryChargeRule();
  const { mutate: updateRule, isPending: isUpdating } = useUpdateDeliveryChargeRule();
  const { mutate: deleteRule } = useDeleteDeliveryChargeRule();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<any | null>(null);
  const [form] = Form.useForm();

  const rules = data?.data ?? [];
  const zones = zonesRes?.data?.data ?? zonesRes?.data ?? [];
  const conditionType = Form.useWatch("conditionType", form);
  const actionType = Form.useWatch("actionType", form);

  const openCreateModal = () => {
    setEditingRule(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const openEditModal = (rule: any) => {
    setEditingRule(rule);
    form.setFieldsValue({
      name: rule.name,
      isActive: rule.isActive,
      priority: rule.priority,
      conditionType: rule.conditionType,
      actionType: rule.actionType,
      conditionAmount: rule.conditionParams?.amount,
      conditionZoneId: rule.conditionParams?.zoneId,
      conditionQuantity: rule.conditionParams?.quantity,
      actionAmount: rule.actionParams?.amount,
      actionPercent: rule.actionParams?.percent,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = () => {
    form.validateFields().then((values) => {
      const conditionParams: any = {};
      if (values.conditionType === "MIN_ORDER_AMOUNT") conditionParams.amount = values.conditionAmount;
      if (values.conditionType === "ZONE") conditionParams.zoneId = values.conditionZoneId;
      if (values.conditionType === "MIN_QUANTITY") conditionParams.quantity = values.conditionQuantity;

      const actionParams: any = {};
      if (values.actionType === "FLAT_DISCOUNT" || values.actionType === "FLAT_OVERRIDE") {
        actionParams.amount = values.actionAmount;
      }
      if (values.actionType === "PERCENTAGE_DISCOUNT") actionParams.percent = values.actionPercent;

      const payload = {
        name: values.name,
        isActive: values.isActive,
        priority: values.priority,
        conditionType: values.conditionType,
        conditionParams,
        actionType: values.actionType,
        actionParams,
      };

      if (editingRule) {
        updateRule({ id: editingRule.id, data: payload }, { onSuccess: () => setIsModalOpen(false) });
      } else {
        createRule(payload, { onSuccess: () => setIsModalOpen(false) });
      }
    });
  };

  const columns = [
    { title: "Name", dataIndex: "name", key: "name" },
    {
      title: "Condition",
      key: "condition",
      render: (_: any, r: any) => <Tag color="geekblue">{r.conditionType}</Tag>,
    },
    {
      title: "Action",
      key: "action",
      render: (_: any, r: any) => <Tag color="green">{r.actionType}</Tag>,
    },
    { title: "Priority", dataIndex: "priority", key: "priority" },
    {
      title: "Status",
      dataIndex: "isActive",
      key: "isActive",
      render: (isActive: boolean) => (
        <span className={isActive ? "text-tertiary" : "text-text-muted"}>{isActive ? "Active" : "Inactive"}</span>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: any, record: any) => (
        <div className="flex gap-2">
          <Button icon={<EditOutlined />} onClick={() => openEditModal(record)} />
          <Popconfirm title="Delete this rule?" onConfirm={() => deleteRule(record.id)}>
            <Button danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <div className="admin-card">
      <div className="flex justify-between items-center mb-4">
        <div>
          <h2 className="admin-section-title">Automatic Delivery Charge Rules</h2>
          <p className="text-sm text-text-secondary/70 mt-1">
            Optional — applied on top of the zone charge above when a rule matches. With no rules, delivery charge
            works exactly as before.
          </p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
          Add Rule
        </Button>
      </div>

      <Table dataSource={rules} columns={columns} loading={isLoading} rowKey="id" pagination={{ pageSize: 10 }} />

      <Modal
        title={editingRule ? "Edit Rule" : "Add Rule"}
        open={isModalOpen}
        onOk={handleSubmit}
        onCancel={() => setIsModalOpen(false)}
        confirmLoading={isCreating || isUpdating}
      >
        <Form form={form} layout="vertical" className="mt-4" initialValues={{ isActive: true, priority: 0 }}>
          <Form.Item name="name" label="Rule Name" rules={[{ required: true }]}>
            <Input placeholder="e.g. Free delivery over ৳2000" />
          </Form.Item>
          <Form.Item name="priority" label="Priority" tooltip="Lower runs first; the first matching rule wins.">
            <InputNumber min={0} className="w-full" />
          </Form.Item>

          <Form.Item name="conditionType" label="Condition" rules={[{ required: true }]}>
            <Select options={CONDITION_TYPES} placeholder="When should this apply?" />
          </Form.Item>
          {conditionType === "MIN_ORDER_AMOUNT" && (
            <Form.Item name="conditionAmount" label="Minimum Order Amount (৳)" rules={[{ required: true }]}>
              <InputNumber min={0} className="w-full" />
            </Form.Item>
          )}
          {conditionType === "ZONE" && (
            <Form.Item name="conditionZoneId" label="Delivery Zone" rules={[{ required: true }]}>
              <Select
                options={zones.map((z: any) => ({ value: z.id, label: z.zoneName }))}
                placeholder="Select zone"
              />
            </Form.Item>
          )}
          {conditionType === "MIN_QUANTITY" && (
            <Form.Item name="conditionQuantity" label="Minimum Item Quantity" rules={[{ required: true }]}>
              <InputNumber min={1} className="w-full" />
            </Form.Item>
          )}

          <Form.Item name="actionType" label="Action" rules={[{ required: true }]}>
            <Select options={ACTION_TYPES} placeholder="What should happen?" />
          </Form.Item>
          {(actionType === "FLAT_DISCOUNT" || actionType === "FLAT_OVERRIDE") && (
            <Form.Item
              name="actionAmount"
              label={actionType === "FLAT_OVERRIDE" ? "New Charge (৳)" : "Discount Amount (৳)"}
              rules={[{ required: true }]}
            >
              <InputNumber min={0} className="w-full" />
            </Form.Item>
          )}
          {actionType === "PERCENTAGE_DISCOUNT" && (
            <Form.Item name="actionPercent" label="Discount Percent (%)" rules={[{ required: true }]}>
              <InputNumber min={0} max={100} className="w-full" />
            </Form.Item>
          )}

          <Form.Item name="isActive" label="Active" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
