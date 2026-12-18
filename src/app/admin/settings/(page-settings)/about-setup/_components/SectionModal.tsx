/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Modal, Form, Input, Select, InputNumber, Button } from "antd";
import { PlusOutlined, DeleteOutlined } from "@ant-design/icons";
import { useEffect } from "react";
import { AboutSection } from "./AboutSectionData";
import RichTextEditor from "@/app/admin/_components/common/RichTextEditor";
import ImageUploadField from "@/components/ui/image-uploader/ImageUploadField";

interface SectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (values: any) => void;
  editingSection: AboutSection | null;
  form: any;
}

// Same shared /media/upload architecture used elsewhere (Products,
// Categories, Banners, Basic Information) — the About hero image no longer
// accepts a manually typed URL.
function HeroImageField({ value, onChange }: { value?: string; onChange?: (v: string) => void }) {
  return (
    <ImageUploadField
      value={value}
      onChange={(v) => onChange?.(v ?? "")}
      folder="about"
      spec="aboutHero"
      label="Hero image"
      emptyValue=""
    />
  );
}

export default function SectionModal({
  isOpen,
  onClose,
  onSave,
  editingSection,
  form,
}: SectionModalProps) {
  const watchedType = Form.useWatch("type", form);

  useEffect(() => {
    if (editingSection) {
      form.setFieldsValue({
        name: editingSection.name,
        type: editingSection.type,
        sortIndex: editingSection.sortIndex,
        title: editingSection.content.title,
        subtitle: editingSection.content.subtitle,
        image: editingSection.content.image,
        missionText: editingSection.content.missionText,
        visionText: editingSection.content.visionText,
        statsList: editingSection.content.statsList || [],
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        statsList: [{ number: "", label: "" }],
      });
    }
  }, [editingSection, isOpen, form]);

  return (
    <Modal
      title={
        <span className="font-bold text-text-secondary">
          {editingSection ? "Edit Section" : "Add Section"}
        </span>
      }
      open={isOpen}
      onCancel={onClose}
      onOk={() => form.submit()}
      okText="Save Section"
      okButtonProps={{ className: "bg-primary hover:bg-primary/90" }}
      width={1200}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={onSave}
        className="mt-4 max-h-[75vh] overflow-y-auto px-1"
      >
        <Form.Item
          name="name"
          label="Section Display Name"
          rules={[{ required: true, message: "Enter name" }]}
        >
          <Input placeholder="e.g. Mission & Vision" className="py-2 rounded-lg" />
        </Form.Item>

        <div className="grid grid-cols-2 gap-4">
          <Form.Item
            name="type"
            label="Section Type"
            rules={[{ required: true, message: "Select type" }]}
          >
            <Select
              placeholder="Select Type"
              options={[
                { value: "hero_banner", label: "Hero Banner" },
                { value: "stats", label: "Stats Counter" },
                { value: "mission_vision", label: "Mission & Vision" },
              ]}
            />
          </Form.Item>

          <Form.Item
            name="sortIndex"
            label="Sort Order"
            rules={[{ required: true, message: "Enter order" }]}
          >
            <InputNumber placeholder="1" className="w-full py-1 rounded-lg" />
          </Form.Item>
        </div>

        {/* ১. Hero Banner Fields */}
        {watchedType === "hero_banner" && (
          <div className="p-4 bg-surface-bg rounded-xl border border-border-subtle space-y-4 mt-2">
            <Form.Item
              name="title"
              label="Hero Title"
              rules={[{ required: true }]}
            >
              <Input placeholder="Enter title" className="rounded-lg" />
            </Form.Item>
            <Form.Item name="subtitle" label="Hero Subtitle">
              <Input.TextArea
                placeholder="Enter subtitle"
                rows={2}
                className="rounded-lg"
              />
            </Form.Item>
            <Form.Item name="image" label="Hero Image">
              <HeroImageField />
            </Form.Item>
          </div>
        )}

        {/* ২. Mission & Vision Fields (With Jodit Rich Text Editor) */}
        {watchedType === "mission_vision" && (
          <div className="p-4 bg-surface-bg rounded-xl border border-border-subtle space-y-6 mt-2">
            <Form.Item
              name="missionText"
              label={<span className="font-semibold text-text-secondary">Mission Description</span>}
              rules={[{ required: true, message: "Mission text is required" }]}
            >
              <RichTextEditor
                placeholder="Write detailed mission text..."
                height={180}
              />
            </Form.Item>

            <Form.Item
              name="visionText"
              label={<span className="font-semibold text-text-secondary">Vision Description</span>}
              rules={[{ required: true, message: "Vision text is required" }]}
            >
              <RichTextEditor
                placeholder="Write detailed vision text..."
                height={180}
              />
            </Form.Item>
          </div>
        )}

        {/* ৩. Stats Counter Dynamic List Fields */}
        {watchedType === "stats" && (
          <div className="p-4 bg-surface-bg rounded-xl border border-border-subtle space-y-4 mt-2">
            <label className="block text-xs font-bold text-text-secondary uppercase tracking-wider mb-2">
              Dynamic Counter Items
            </label>
            <Form.List name="statsList">
              {(fields, { add, remove }) => (
                <div className="space-y-3">
                  {fields.map(({ key, name, ...restField }) => (
                    <div
                      key={key}
                      className="flex items-center gap-3 bg-white p-3 rounded-lg border border-border-subtle shadow-sm"
                    >
                      <Form.Item
                        {...restField}
                        name={[name, "number"]}
                        rules={[{ required: true, message: "Missing number" }]}
                        className="mb-0 flex-1"
                      >
                        <Input placeholder="e.g. 120+" />
                      </Form.Item>
                      <Form.Item
                        {...restField}
                        name={[name, "label"]}
                        rules={[{ required: true, message: "Missing label" }]}
                        className="mb-0 flex-[2]"
                      >
                        <Input placeholder="e.g. Projects Completed" />
                      </Form.Item>
                      <Button
                        type="text"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => remove(name)}
                      />
                    </div>
                  ))}
                  <Button
                    type="dashed"
                    onClick={() => add()}
                    block
                    icon={<PlusOutlined />}
                    className="mt-2"
                  >
                    Add Stat Item
                  </Button>
                </div>
              )}
            </Form.List>
          </div>
        )}
      </Form>
    </Modal>
  );
}