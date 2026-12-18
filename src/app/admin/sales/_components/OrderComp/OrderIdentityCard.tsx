"use client";

import { Descriptions, Tag } from "antd";
import { courierOf, hasCourierData, identityOf, safeTrackingUrl } from "@/lib/orderIdentity";

// Phase 11EE: the same four identity facts for EVERY order (Bikubuy website or third-party), plus the courier-compatible
// fields. Read-only: no courier integration exists yet, so those fields are simply empty until a later phase fills them.
export default function OrderIdentityCard({ order }: { order: any }) {
  const id = identityOf(order);
  const courier = courierOf(order);
  const link = safeTrackingUrl(courier.trackingUrl);
  return (
    <div className="admin-card mb-6">
      <h2 className="admin-section-title">Platform & fulfilment</h2>
      <Descriptions column={{ xs: 1, md: 2 }} size="small" bordered>
        <Descriptions.Item label="Platform">
          <Tag color={id.kind === "WEBSITE" ? "green" : "cyan"}>{id.platformName}</Tag>
        </Descriptions.Item>
        <Descriptions.Item label="Platform order ID">{id.platformOrderId || "—"}</Descriptions.Item>
        <Descriptions.Item label="Internal order number">{id.orderNumber || "—"}</Descriptions.Item>
        <Descriptions.Item label="External order number">
          {id.externalOrderNumber || <span className="text-text-secondary/60">None</span>}
        </Descriptions.Item>
        <Descriptions.Item label="Courier">
          {hasCourierData(order) ? courier.courierName || "—" : <span className="text-text-secondary/60">Not assigned yet</span>}
        </Descriptions.Item>
        <Descriptions.Item label="Consignment ID">{courier.consignmentId || "—"}</Descriptions.Item>
        <Descriptions.Item label="Tracking number">
          {link && courier.trackingNumber ? (
            <a href={link} target="_blank" rel="noopener noreferrer nofollow" className="underline">{courier.trackingNumber}</a>
          ) : (
            courier.trackingNumber || "—"
          )}
        </Descriptions.Item>
        <Descriptions.Item label="Courier status">{courier.courierStatus || "—"}</Descriptions.Item>
      </Descriptions>
    </div>
  );
}
