/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import { Button, Input, Skeleton, message } from "antd";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

export default function OrderNumberingComp() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedPrefix, setSavedPrefix] = useState<string>("BK");
  const [prefix, setPrefix] = useState<string>("");

  const PREFIX_RE = /^[A-Z0-9]{1,8}$/;

  // ডাটা ফেচ করার জন্য overview রাউট কল করা হচ্ছে
  useEffect(() => {
    async function fetchOrderNumbering() {
      try {
        setLoading(true);
        const res = await clientApi.get(endpoints.orderNumbering.overview);
        // ব্যাকএন্ডের রেসপন্স স্ট্রাকচার অনুযায়ী গ্লোবাল বা ডিফল্ট প্রিফিক্স সেট করা হচ্ছে
        const currentPrefix =
          (res.data?.data ?? res.data)?.global?.prefix || "BK";
        setSavedPrefix(currentPrefix.toUpperCase());
        setPrefix(currentPrefix.toUpperCase());
      } catch (error: any) {
        message.error(
          error?.message || "Failed to load order numbering settings",
        );
      } finally {
        setLoading(false);
      }
    }

    fetchOrderNumbering();
  }, []);

  const handleSave = async () => {
    try {
      setSaving(true);
      // Global prefix is stored in the existing "order_numbering" site setting
      // (the same key the backend reads when it generates order numbers).
      await clientApi.post(endpoints.settings.upsert, {
        key: "order_numbering",
        value: { prefix },
      });
      // Re-read from the backend so the UI reflects what was actually saved.
      const res = await clientApi.get(endpoints.orderNumbering.overview);
      const persisted = String(
        (res.data?.data ?? res.data)?.global?.prefix ?? "",
      ).toUpperCase();
      if (persisted !== prefix) {
        throw new Error("The prefix was not saved. Please try again.");
      }
      setSavedPrefix(persisted);
      setPrefix(persisted);
      message.success("Order numbering prefix updated successfully!");
    } catch (error: any) {
      const apiMsg = error?.response?.data?.message;
      message.error(
        (Array.isArray(apiMsg) ? apiMsg.join(", ") : apiMsg) ||
          error?.message ||
          "Failed to save prefix",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 3 }} />
      </div>
    );
  }

  const valid = PREFIX_RE.test(prefix);
  const changed = prefix !== savedPrefix;

  return (
    <div className="admin-card max-w-xl space-y-4">
      <div>
        <label className="mb-1 block text-sm font-medium">
          Order number prefix
        </label>
        <Input
          value={prefix}
          maxLength={8}
          status={valid ? undefined : "error"}
          onChange={(e) =>
            setPrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
          }
          className="w-48!"
        />
        {!valid && (
          <p className="mt-1 text-sm text-red-600">
            Use 1–8 letters or digits.
          </p>
        )}
      </div>
      <p className="text-sm">
        Next orders will look like <b>{valid ? prefix : "…"}000001</b>,{" "}
        <b>{valid ? prefix : "…"}000002</b>, …
      </p>
      <ul className="list-disc space-y-1 pl-5 text-sm text-text-secondary">
        <li>
          The number part is generated automatically and is never reused or
          reset.
        </li>
        <li>
          Changing the prefix does not rename existing orders; only new orders
          use it, and the counter simply continues.
        </li>
        <li>
          Invoices, emails, customer and admin pages all show this same order
          number.
        </li>
      </ul>
      <Button
        type="primary"
        disabled={!valid || !changed}
        loading={saving}
        onClick={handleSave}
      >
        Save prefix
      </Button>
    </div>
  );
}
