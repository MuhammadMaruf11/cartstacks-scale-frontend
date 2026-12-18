/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import { Alert, Button, Input, InputNumber, Modal, Select } from "antd";
import { buildBulkEditChanges, type BulkEditDraft } from "@/lib/orderActions";
import { SOURCE_OPTIONS } from "../types/orderSource";
import { useAdminRoleHint } from "@/hooks/useSuperAdminHint";
import type { BulkOrderEditChanges } from "@/services/bulkService";

interface Props {
  open: boolean;
  /** "platform" = only the sales-platform assignment; "edit" = every supported field. */
  mode: "edit" | "platform";
  count: number;
  /** Delivery charge / discount need orders.edit_pricing (the server enforces it too). */
  canEditPricing: boolean;
  onClose: () => void;
  /** Valid changes: the caller opens the order-by-order review (a dry run) before anything is written. */
  onContinue: (changes: BulkOrderEditChanges) => void;
}

const label = "mb-1 block text-xs font-medium text-text-secondary";

// Step 1 of a bulk edit: pick the values. Only filled fields are applied; every order is then reviewed individually
// (orders that cannot take a field are skipped with a reason, never half-edited). Customer, address, items, SKU,
// quantity and unit price are per-order data and stay in the single-order editor.
export default function BulkEditOrdersModal({ open, mode, count, canEditPricing, onClose, onContinue }: Props) {
  const roleHint = useAdminRoleHint();
  const canEditPaymentMethod = roleHint === "SUPER_ADMIN";
  const [draft, setDraft] = useState<BulkEditDraft>({});
  const [problems, setProblems] = useState<string[]>([]);

  useEffect(() => {
    if (open) {
      setDraft({});
      setProblems([]);
    }
  }, [open, mode]);

  const set = (p: Partial<BulkEditDraft>) => setDraft((d) => ({ ...d, ...p }));

  const submit = () => {
    const { changes, problems } = buildBulkEditChanges(mode === "platform" ? { sourcePlatform: draft.sourcePlatform } : draft);
    if (mode === "platform" && !draft.sourcePlatform) problems.splice(0, problems.length, "Choose a platform");
    setProblems(problems);
    if (!problems.length) onContinue(changes as BulkOrderEditChanges);
  };

  return (
    <Modal
      open={open}
      title={mode === "platform" ? `Assign platform — ${count} order${count === 1 ? "" : "s"}` : `Edit fields — ${count} order${count === 1 ? "" : "s"}`}
      onCancel={onClose}
      mask={{ closable: false }}
      destroyOnHidden
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" onClick={submit}>
            Review changes
          </Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-text-secondary">
        {mode === "platform"
          ? "Sets the sales platform (channel) of the selected orders. A customer checkout on the website keeps its CartStacks Scale channel, and a third-party order keeps its own platform identity (name and order ID); those are listed as skipped in the review."
          : "Only the fields you fill in are changed. You will review every order before anything is saved."}
      </p>
      {problems.length > 0 && <Alert type="error" showIcon className="mb-3" title={problems.join(" · ")} />}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={label} htmlFor="be-platform">Sales platform</label>
          <Select
            id="be-platform"
            allowClear
            className="w-full"
            placeholder="Leave unchanged"
            value={draft.sourcePlatform}
            onChange={(v) => set({ sourcePlatform: v })}
            options={SOURCE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          />
        </div>
        {mode === "edit" && (
          <>
            {canEditPricing && (
              <>
                <div>
                  <label className={label} htmlFor="be-delivery">Delivery charge (৳)</label>
                  <InputNumber id="be-delivery" className="w-full" min={0} precision={2} value={draft.deliveryCharge ?? null} onChange={(v) => set({ deliveryCharge: v })} placeholder="Leave unchanged" />
                </div>
                <div>
                  <label className={label} htmlFor="be-discount">Discount (৳)</label>
                  <InputNumber id="be-discount" className="w-full" min={0} precision={2} value={draft.discountAmount ?? null} onChange={(v) => set({ discountAmount: v })} placeholder="Leave unchanged" />
                </div>
              </>
            )}
            {canEditPaymentMethod && <div>
              <label className={label} htmlFor="be-method">Payment method (third-party)</label>
              <Input id="be-method" maxLength={40} value={draft.paymentMethod} onChange={(e) => set({ paymentMethod: e.target.value })} placeholder="Leave unchanged" />
            </div>}
            <div>
              <label className={label} htmlFor="be-ext-status">Source status (third-party)</label>
              <Input id="be-ext-status" maxLength={60} value={draft.externalStatus} onChange={(e) => set({ externalStatus: e.target.value })} placeholder="Leave unchanged" />
            </div>
            <div className="sm:col-span-2">
              <label className={label} htmlFor="be-ext-pay">Source payment status (third-party)</label>
              <Input id="be-ext-pay" maxLength={60} value={draft.externalPaymentStatus} onChange={(e) => set({ externalPaymentStatus: e.target.value })} placeholder="Leave unchanged" />
            </div>
            {!canEditPricing && (
              <p className="sm:col-span-2 text-xs text-text-muted">Delivery charge and discount need the “orders.edit_pricing” permission, so they are not shown.</p>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
