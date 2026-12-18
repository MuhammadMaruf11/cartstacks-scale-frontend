"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Input, Modal, message } from "antd";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { replaceProductRow } from "@/lib/inlineProductEdit";
import { evaluatePriceEdit, priceAfterRegularEdit } from "@/lib/priceEdit";

type Props = { productId: string; variation: any; variationLabel: string };

export default function PriceEditModal({ productId, variation, variationLabel }: Props) {
  const [open, setOpen] = useState(false);
  const [regular, setRegular] = useState(String(variation.price ?? ""));
  const [final, setFinal] = useState(String(variation.salePrice ?? variation.price ?? ""));
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();
  const evaluation = evaluatePriceEdit(regular, final);
  const valid = evaluation.valid;
  const discount = evaluation.valid ? evaluation.discount : null;

  async function save() {
    if (!valid || saving) return;
    setSaving(true);
    try {
      const res = await clientApi.patch(endpoints.products.updateVariationPrice(productId, variation.id), {
        price: evaluation.valid ? evaluation.regular : 0,
        expectedPrice: Number(variation.price),
        finalPrice: evaluation.valid ? evaluation.final : 0,
        expectedFinalPrice: Number(variation.salePrice ?? variation.price),
      });
      const result = res.data?.data ?? res.data;
      queryClient.setQueriesData({ queryKey: ["products"] }, (old: any) => replaceProductRow(old, result.product));
      queryClient.invalidateQueries({ queryKey: ["products"], refetchType: "none" });
      message.success("Price updated.");
      setOpen(false);
    } catch (err: any) {
      message.error(err?.response?.data?.message || "Could not update this price. Refresh and try again.");
    } finally {
      setSaving(false);
    }
  }

  return <>
    <Button size="small" onClick={() => { setRegular(String(variation.price ?? "")); setFinal(String(variation.salePrice ?? variation.price ?? "")); setOpen(true); }}>Edit price</Button>
    <Modal title={`Edit price — ${variationLabel}`} open={open} onCancel={() => !saving && setOpen(false)} footer={null} destroyOnHidden>
      <div className="space-y-4">
        <label className="block">Regular price<Input aria-label="Regular price" inputMode="numeric" value={regular} onChange={(e) => { const [nextRegular, nextFinal] = priceAfterRegularEdit(regular, final, e.target.value); setRegular(nextRegular); setFinal(nextFinal); }} /></label>
        <label className="block">Final selling price<Input aria-label="Final selling price" inputMode="numeric" value={final} onChange={(e) => setFinal(e.target.value)} /></label>
        <div aria-live="polite">Discount: {discount === null ? "Enter valid whole prices; final price cannot exceed regular price." : `৳${discount.toLocaleString("en-US")} (FLAT)`}</div>
        <div className="flex justify-end gap-2"><Button onClick={() => setOpen(false)} disabled={saving}>Cancel</Button><Button type="primary" onClick={save} loading={saving} disabled={!valid}>Save</Button></div>
      </div>
    </Modal>
  </>;
}
