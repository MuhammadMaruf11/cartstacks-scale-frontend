"use client";

import { Alert, Button, Modal, Radio, Space, Tag } from "antd";

// PLACEHOLDER ONLY (Phase 11EG). The courier choice is shown so the screen is ready for the integration phase, but nothing here
// is wired up: no courier API is called, no booking or tracking number is created, no order is changed, and every option is
// disabled. Pathao / RedX / Steadfast are listed by name only.
const COURIERS = ["Pathao", "RedX", "Steadfast"] as const;

interface Props {
  open: boolean;
  count: number;
  onClose: () => void;
}

export default function CourierPlaceholderModal({ open, count, onClose }: Props) {
  return (
    <Modal
      open={open}
      title={`Assign courier — ${count} order${count === 1 ? "" : "s"}`}
      onCancel={onClose}
      footer={<Button onClick={onClose}>Close</Button>}
      destroyOnHidden
    >
      <Alert
        type="info"
        showIcon
        className="mb-3"
        title="Courier integration is coming soon"
        description="Courier booking is not connected yet. Nothing is sent to a courier and none of the selected orders is changed."
      />
      <Radio.Group disabled value={undefined} aria-label="Courier (not available yet)">
        <Space direction="vertical">
          {COURIERS.map((c) => (
            <Radio key={c} value={c}>
              {c} <Tag className="ml-1">Coming soon</Tag>
            </Radio>
          ))}
        </Space>
      </Radio.Group>
    </Modal>
  );
}
