/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState, useEffect } from "react";
import { Skeleton } from "antd";
import PaymentGatewayForm from "./PaymentGatewayForm";
import { initialGateways } from "./PaymentGatewayData";
import { useSiteSetting, useSaveSiteSetting } from "@/hooks/useSettings";

interface Gateway {
  id: string;
  name: string;
  provider: string;
  status: boolean;
  mode: string;
  charge: string;
}

const SETTING_KEY = "payment_gateway";
const PUBLIC_SETTING_KEY = "payment_methods_public";

export default function PaymentGatewayComp() {
  const { data, isLoading } = useSiteSetting(SETTING_KEY);
  const { mutate: save, isPending: saving } = useSaveSiteSetting(SETTING_KEY);
  const { mutate: savePublic, isPending: savingPublic } = useSaveSiteSetting(PUBLIC_SETTING_KEY);

  const savedGateways: Gateway[] | undefined = (data?.data?.value ?? data?.value)?.gateways;
  const [gateways, setGateways] = useState<Gateway[]>(initialGateways);
  const [selectedGateway, setSelectedGateway] = useState<Gateway | null>(null);

  useEffect(() => {
    const source = savedGateways && savedGateways.length > 0 ? savedGateways : initialGateways;
    setGateways(source);
    setSelectedGateway((prev) => prev ?? source[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedGateways]);

  const handleSave = (values: any) => {
    if (!selectedGateway) return;
    // Only id/name/status/mode ever leave this form's own credential fields
    // (apiKey/apiSecret) — those stay under the admin-only "payment_gateway"
    // key and are never mirrored to the public-readable one below.
    const { apiKey: _apiKey, apiSecret: _apiSecret, ...safeValues } = values;
    const updatedGateways = gateways.map((g) => (g.id === selectedGateway.id ? { ...g, ...values } : g));
    setGateways(updatedGateways);
    setSelectedGateway({ ...selectedGateway, ...values });
    save({ gateways: updatedGateways });

    savePublic({
      methods: updatedGateways
        .filter((g) => g.status === true)
        .map((g) => ({
          id: g.id,
          name: g.id === selectedGateway.id ? safeValues.name ?? g.name : g.name,
          mode: g.mode,
        })),
    });
  };

  if (isLoading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  return (
    <div className="">
      <div className="mx-auto">
        <div className="admin-page-header">

          <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Payment Gateway Management</h1>
<p className="admin-page-desc">Enable payment methods and configure their credentials.</p>
</div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="admin-card p-4 h-fit space-y-2">
            <h3 className="font-semibold text-text-secondary px-3 pb-2 border-b border-border-subtle">
              Available Methods
            </h3>
            {gateways.map((gateway) => (
              <button
                key={gateway.id}
                onClick={() => setSelectedGateway(gateway)}
                className={`w-full flex items-center justify-between p-3 rounded-lg text-left transition-all ${
                  selectedGateway?.id === gateway.id
                    ? "bg-primary/5 text-primary font-semibold border border-primary/20"
                    : "hover:bg-surface-bg text-text-secondary"
                }`}
              >
                <span>{gateway.name}</span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full ${
                    gateway.status ? "bg-tertiary/10 text-tertiary" : "bg-surface-muted text-text-secondary/70"
                  }`}
                >
                  {gateway.status ? "active" : "inactive"}
                </span>
              </button>
            ))}
          </div>

          <div className="lg:col-span-2">
            {selectedGateway && (
              <PaymentGatewayForm key={selectedGateway.id} gateway={selectedGateway} onFinish={handleSave} saving={saving || savingPublic} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
