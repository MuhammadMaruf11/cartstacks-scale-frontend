"use client";

import { Skeleton } from "antd";
import DuplicateOrderBlockForm from "./DuplicateOrderBlockForm";
import { useSiteSetting, useSaveSiteSetting } from "@/hooks/useSettings";

const SETTING_KEY = "duplicate_order_block";

const DEFAULTS = {
  blockByPhone: "yes" as const,
  blockByIp: "yes" as const,
  maxDuplicateAllowed: 2,
  blockDuration: "24",
  blockMessage:
    "You have already placed an order with this phone number or IP. Please wait before placing another order.",
};

export default function DuplicateOrderBlockComp() {
  const { data, isLoading } = useSiteSetting(SETTING_KEY);
  const { mutate: save, isPending: saving } = useSaveSiteSetting(SETTING_KEY);

  const initialValues = { ...DEFAULTS, ...(data?.data?.value ?? data?.value ?? {}) };

  if (isLoading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  return (
    <div className=" bg-surface-bg ">
      <div className=" mx-auto">
        {/* IP-based blocking can be toggled here but is only enforced for
            phone number — see orders.service.ts enforceDuplicateOrderBlock
            for why real IP capture isn't wired up yet. */}
        <DuplicateOrderBlockForm initialValues={initialValues} onFinish={(values: any) => save(values)} saving={saving} />
      </div>
    </div>
  );
}
