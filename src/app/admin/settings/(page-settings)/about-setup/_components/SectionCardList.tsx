"use client";

import { Button, Switch } from "antd";
import {
  EditOutlined,
  DeleteOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
} from "@ant-design/icons";
import { AboutSection } from "./AboutSectionData";

interface SectionCardListProps {
  sections: AboutSection[];
  onToggleStatus: (id: string) => void;
  onMove: (index: number, direction: "up" | "down") => void;
  onEdit: (section: AboutSection) => void;
  onDelete: (id: string) => void;
}

export default function SectionCardList({
  sections,
  onToggleStatus,
  onMove,
  onEdit,
  onDelete,
}: SectionCardListProps) {
  return (
    <div className="space-y-4">
      {sections
        .sort((a, b) => a.sortIndex - b.sortIndex)
        .map((section, index) => (
          <div
            key={section.id}
            className="admin-card flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-4">
              <span className="w-8 h-8 rounded-lg bg-surface-muted flex items-center justify-center font-bold text-text-secondary/80 text-sm">
                {section.sortIndex}
              </span>
              <div>
                <h3 className="admin-section-title">{section.name}</h3>
                <span className="text-xs font-semibold px-2 py-0.5 bg-primary/5 text-primary rounded">
                  Type: {section.type}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <Switch
                checked={section.isActive}
                onChange={() => onToggleStatus(section.id)}
              />
              <div className="flex items-center gap-1">
                <Button
                  size="small"
                  icon={<ArrowUpOutlined />}
                  disabled={index === 0}
                  onClick={() => onMove(index, "up")}
                />
                <Button
                  size="small"
                  icon={<ArrowDownOutlined />}
                  disabled={index === sections.length - 1}
                  onClick={() => onMove(index, "down")}
                />
              </div>
              <Button
                size="small"
                icon={<EditOutlined />}
                onClick={() => onEdit(section)}
              />
              <Button
                size="small"
                danger
                icon={<DeleteOutlined />}
                onClick={() => onDelete(section.id)}
              />
            </div>
          </div>
        ))}
    </div>
  );
}
