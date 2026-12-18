/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Form,
  Input,
  Button,
  Table,
  Modal,
  Space,
  Popconfirm,
  Tabs,
  Skeleton,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SaveOutlined,
  SettingOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
import {
  FOOTER_SETUP_DATA,
  FooterConfig,
  FooterLinkItem,
} from "./FooterSetupData";
import { notify } from "@/lib/notify";
import { useSiteSetting, useSaveSiteSetting } from "@/hooks/useSettings";

const SETTING_KEY = "footer_setup";

export default function FooterSetupComp() {
  const { data: savedSetting, isLoading } = useSiteSetting(SETTING_KEY);
  const { mutate: persist, isPending: persisting } = useSaveSiteSetting(SETTING_KEY);

  // Single source of truth for the page. Loaded ONCE from the saved setting (merged over the
  // defaults so older saved shapes still work). Nothing here ever saves by itself: saving is an
  // explicit admin action (below), so merely opening the page can no longer toast or write.
  const [config, setConfig] = useState<FooterConfig | null>(null);
  const [generalForm] = Form.useForm();
  const [linkForm] = Form.useForm();

  useEffect(() => {
    if (isLoading || config) return;
    const saved = savedSetting?.data?.value ?? savedSetting?.value;
    const initial = { ...FOOTER_SETUP_DATA, ...(saved && typeof saved === "object" ? saved : {}) } as FooterConfig;
    setConfig(initial);
  }, [isLoading, savedSetting, config]);

  // Persist a full new config. The success toast comes from useSaveSiteSetting AFTER the API
  // confirms; local state (and the modal) only update on success, so a failed save never looks saved.
  const save = (next: FooterConfig, onDone?: () => void) => {
    if (config && JSON.stringify(next) === JSON.stringify(config)) {
      notify.info("No changes to save");
      onDone?.();
      return;
    }
    persist(next as any, {
      onSuccess: () => {
        setConfig(next);
        onDone?.();
      },
    });
  };

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTabType, setActiveTabType] = useState<
    "customerService" | "company"
  >("customerService");
  const [editingItem, setEditingItem] = useState<FooterLinkItem | null>(null);

  // General Settings Save
  const handleSaveGeneralSettings = (values: any) => {
    if (!config) return;
    const trimmed = Object.fromEntries(
      Object.entries(values).map(([k, v]) => [k, typeof v === "string" ? v.trim() : v]),
    );
    save({ ...config, ...trimmed });
  };

  // Open Modal for Add/Edit Link
  const handleOpenModal = (
    type: "customerService" | "company",
    item?: FooterLinkItem,
  ) => {
    setActiveTabType(type);
    if (item) {
      setEditingItem(item);
      linkForm.setFieldsValue(item);
    } else {
      setEditingItem(null);
      linkForm.resetFields();
    }
    setIsModalOpen(true);
  };

  // Save Link Item (Customer Service or Company)
  const handleSaveLinkItem = (values: any) => {
    if (!config) return;
    const targetList = config[activeTabType];
    const clean = { ...values, name: String(values.name).trim(), path: String(values.path).trim() };
    const next: FooterConfig = editingItem
      ? {
          ...config,
          [activeTabType]: targetList.map((item) => (item.id === editingItem.id ? { ...item, ...clean } : item)),
        }
      : { ...config, [activeTabType]: [...targetList, { id: Date.now().toString(), ...clean } as FooterLinkItem] };
    save(next, () => setIsModalOpen(false));
  };

  // Delete Link Item
  const handleDeleteLinkItem = (
    type: "customerService" | "company",
    id: string,
  ) => {
    if (!config) return;
    save({ ...config, [type]: config[type].filter((item) => item.id !== id) });
  };

  // Table Columns Generator for Links
  const getLinkColumns = (type: "customerService" | "company") => [
    {
      title: "Menu Name",
      dataIndex: "name",
      key: "name",
      render: (text: string) => (
        <span className="font-semibold text-text-secondary">{text}</span>
      ),
    },
    {
      title: "URL Path",
      dataIndex: "path",
      key: "path",
      render: (path: string) => (
        <code className="text-tertiary bg-tertiary/10 px-2 py-1 rounded">
          {path}
        </code>
      ),
    },
    {
      title: "Action",
      key: "action",
      width: 110,
      align: "center" as const,
      render: (_: any, record: FooterLinkItem) => (
        <Space size="small">
          <Button
            type="text"
            icon={<EditOutlined className="text-primary" />}
            onClick={() => handleOpenModal(type, record)}
          />
          <Popconfirm
            title="Delete this link?"
            onConfirm={() => handleDeleteLinkItem(type, record.id)}
            okText="Yes"
            cancelText="No"
          >
            <Button
              type="text"
              icon={<DeleteOutlined className="text-badge-discount" />}
            />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  if (isLoading || !config) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Tabs
        defaultActiveKey="1"
        type="card"
        className="admin-card"
        items={[
          {
            key: "1",
            label: (
              <span>
                <SettingOutlined /> General Settings
              </span>
            ),
            children: (
              <Form
                form={generalForm}
                layout="vertical"
                initialValues={config}
                onFinish={handleSaveGeneralSettings}
                className="space-y-4 pt-4"
              >
                <div className="p-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Dead field removed: "Company/Logo Text" had no
                        public consumer at all — the real footer logo
                        (image) comes from Basic Information's footerLogo,
                        set via a proper Cloudinary upload. See Part 15/A4. */}
                    <div className="md:col-span-2 bg-primary/5 border border-primary/20 text-primary text-sm rounded-lg px-4 py-3">
                      The footer logo is managed in{" "}
                      <Link href="/admin/settings/basic-information" className="font-semibold underline">
                        Basic Information
                      </Link>
                      .
                    </div>
                    <Form.Item
                      label="Support Phone Number"
                      name="phone"
                      extra="Optional. Empty = verified seller details from server configuration."
                    >
                      <Input />
                    </Form.Item>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Form.Item
                      label="Support Email"
                      name="email"
                      extra="Optional. Empty = verified seller details from server configuration."
                    >
                      <Input />
                    </Form.Item>
                    <Form.Item
                      label="App Download Section Title"
                      name="appDownloadTitle"
                    >
                      <Input />
                    </Form.Item>
                  </div>
                  <Form.Item
                    label="Office Address"
                    name="address"
                    extra="Optional. Leave empty to use the verified seller details from server configuration."
                  >
                    <Input.TextArea rows={2} />
                  </Form.Item>
                  <Form.Item
                    label="Copyright Text"
                    name="copyright"
                    rules={[{ required: true }]}
                  >
                    <Input />
                  </Form.Item>
                  <Button
                    type="primary"
                    htmlType="submit"
                    loading={persisting}
                    icon={<SaveOutlined />}
                    className="bg-primary hover:bg-primary/90"
                  >
                    Save General Settings
                  </Button>
                </div>
              </Form>
            ),
          },
          {
            key: "2",
            label: (
              <span>
                <UnorderedListOutlined /> Customer Service Links
              </span>
            ),
            children: (
              <div className="space-y-4 p-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-md font-bold text-text-secondary">
                    Customer Service Menu List
                  </h3>
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    className="bg-primary hover:bg-primary/90"
                    onClick={() => handleOpenModal("customerService")}
                  >
                    Add Service Link
                  </Button>
                </div>
                <Table
                  columns={getLinkColumns("customerService")}
                  dataSource={config.customerService}
                  rowKey="id"
                  pagination={false}
                  bordered
                />
              </div>
            ),
          },
          {
            key: "3",
            label: (
              <span>
                <UnorderedListOutlined /> Company Links
              </span>
            ),
            children: (
              <div className="space-y-4 p-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-md font-bold text-text-secondary">
                    Company Menu List
                  </h3>
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    className="bg-primary hover:bg-primary/90"
                    onClick={() => handleOpenModal("company")}
                  >
                    Add Company Link
                  </Button>
                </div>
                <Table
                  columns={getLinkColumns("company")}
                  dataSource={config.company}
                  rowKey="id"
                  pagination={false}
                  bordered
                />
              </div>
            ),
          },
        ]}
      />

      {/* Add/Edit Link Modal */}
      <Modal
        title={
          editingItem
            ? `Edit ${activeTabType === "customerService" ? "Customer Service" : "Company"} Link`
            : `Add New Link`
        }
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
      >
        <Form
          form={linkForm}
          layout="vertical"
          onFinish={handleSaveLinkItem}
          className="pt-2"
        >
          <Form.Item label="Link Name" name="name" rules={[{ required: true }]}>
            <Input placeholder="e.g. Privacy Policy" />
          </Form.Item>
          <Form.Item label="URL Path" name="path" rules={[{ required: true }]}>
            <Input placeholder="e.g. /privacy-policy" />
          </Form.Item>
          <div className="flex justify-end gap-2 pt-4">
            <Button onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button
              type="primary"
              htmlType="submit"
                    loading={persisting}
              className="bg-primary hover:bg-primary/90"
            >
              Save Link
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
