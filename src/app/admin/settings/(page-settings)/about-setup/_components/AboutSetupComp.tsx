/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Form, Skeleton } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { initialAboutSections, AboutSection } from "./AboutSectionData";
import SectionCardList from "./SectionCardList";
import SectionModal from "./SectionModal";
import { useSiteSetting, useSaveSiteSetting } from "@/hooks/useSettings";

const SETTING_KEY = "about_setup";

export default function AboutSetupComp() {
  const { data: savedSetting, isLoading } = useSiteSetting(SETTING_KEY);
  const { mutate: persist } = useSaveSiteSetting(SETTING_KEY);

  const [sections, setSections] =
    useState<AboutSection[]>(initialAboutSections);
  const hasLoadedInitial = useRef(false);

  useEffect(() => {
    if (!isLoading && !hasLoadedInitial.current) {
      const saved = savedSetting?.data?.value ?? savedSetting?.value;
      if (saved?.sections) setSections(saved.sections);
      hasLoadedInitial.current = true;
    }
  }, [isLoading, savedSetting]);

  useEffect(() => {
    if (!hasLoadedInitial.current) return;
    persist({ sections } as any);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sections]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<AboutSection | null>(
    null,
  );
  const [form] = Form.useForm();

  if (isLoading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  }

  // স্ট্যাটাস টগল (Active/Inactive)
  const handleToggleStatus = (id: string) => {
    setSections((prev) =>
      prev.map((sec) =>
        sec.id === id ? { ...sec, isActive: !sec.isActive } : sec,
      ),
    );
  };

  // সর্ট অর্ডার হ্যান্ডলার (Up/Down)
  const handleMove = (index: number, direction: "up" | "down") => {
    const newSections = [...sections];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newSections.length) return;

    const temp = newSections[index].sortIndex;
    newSections[index].sortIndex = newSections[targetIndex].sortIndex;
    newSections[targetIndex].sortIndex = temp;

    const tempSec = newSections[index];
    newSections[index] = newSections[targetIndex];
    newSections[targetIndex] = tempSec;

    setSections(newSections);
  };

  // ডিলিট হ্যান্ডলার
  const handleDelete = (id: string) => {
    setSections((prev) => prev.filter((sec) => sec.id !== id));
  };

  // সেভ বা আপডেট হ্যান্ডলার
  const handleSave = (values: any) => {
    if (editingSection) {
      setSections((prev) =>
        prev.map((sec) =>
          sec.id === editingSection.id
            ? {
                ...sec,
                name: values.name,
                type: values.type,
                sortIndex: values.sortIndex,
                content: {
                  title: values.title,
                  subtitle: values.subtitle,
                  image: values.image,
                  missionText: values.missionText,
                  visionText: values.visionText,
                  statsList: values.statsList || sec.content.statsList,
                },
              }
            : sec,
        ),
      );
    } else {
      const newSec: AboutSection = {
        id: Date.now().toString(),
        name: values.name,
        type: values.type,
        sortIndex: values.sortIndex || sections.length + 1,
        isActive: true,
        content: {
          title: values.title,
          subtitle: values.subtitle,
          image: values.image,
          missionText: values.missionText,
          visionText: values.visionText,
          statsList: values.statsList,
        },
      };
      setSections((prev) => [...prev, newSec]);
    }
    setIsModalOpen(false);
    setEditingSection(null);
    form.resetFields();
  };

  return (
    <div className="mx-auto bg-surface-bg">

      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
          <h1 className="admin-page-title">
            About Page Setup
          </h1>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          className="py-5! px-4 rounded-lg flex items-center bg-primary hover:bg-primary/90"
          onClick={() => {
            setEditingSection(null);
            form.resetFields();
            setIsModalOpen(true);
          }}
        >
          Add New Section
        </Button>
      </div>

      <SectionCardList
        sections={sections}
        onToggleStatus={handleToggleStatus}
        onMove={handleMove}
        onEdit={(sec) => {
          setEditingSection(sec);
          setIsModalOpen(true);
        }}
        onDelete={handleDelete}
      />

      <SectionModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingSection(null);
          form.resetFields();
        }}
        onSave={handleSave}
        editingSection={editingSection}
        form={form}
      />
    </div>
  );
}
