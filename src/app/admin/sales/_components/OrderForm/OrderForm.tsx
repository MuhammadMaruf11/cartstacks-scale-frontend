/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useAdminRoleHint } from "@/hooks/useSuperAdminHint";
import { useProcessingOverrideState } from "@/hooks/useOrders";
import { overrideEditUnlocked, readOverrideState, shouldQueryOverride } from "@/lib/processingOverride";
import { computeCodFee, orderFeeLabel } from "@/lib/checkoutPricing";
import { useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Alert, AutoComplete, Button, Checkbox, Input, InputNumber, Radio, Select, Switch } from "antd";
import { useCreateManagedOrder, useUpdateManagedOrder } from "@/hooks/useOrderManage";
import { useOrderPlatforms } from "@/hooks/useOrders";
import { useCustomers } from "@/hooks/useCustomers";
import { useDebounce } from "@/hooks/useDebounce";
import { useOrderAccess } from "@/hooks/useOrderAccess";
import { usePermissions } from "@/hooks/usePermissions";
import { checkoutService } from "@/services/checkoutService";
import { notify } from "@/lib/notify";
import { describeOrderApiError } from "@/lib/orderCrudError";
import { orderKind } from "@/lib/orderActions";
import {
  buildCreateBody,
  buildEditBody,
  computeFormTotals,
  emptyForm,
  fieldOfServerProblem,
  formFromOrder,
  itemsEditBlocker,
  validateOrderForm,
  type FormErrors,
  type OrderFormValues,
} from "@/lib/orderForm";
import { conversionBlocker, createPlatformChoices, editPlatformChoices, isConversion, needsPlatformName, CHANNEL_DEFAULT_NAME } from "@/lib/orderPlatformRules";
import OrderItemsEditor from "./OrderItemsEditor";

const taka = (v: number) => `৳${v.toLocaleString("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const unwrapList = (res: any): any[] => {
  const v = res?.data?.data ?? res?.data ?? res;
  return Array.isArray(v) ? v : [];
};

const Field = ({ label, required, error, hint, children }: { label: string; required?: boolean; error?: string; hint?: string; children: ReactNode }) => (
  <div>
    <label className="mb-1 block text-sm font-medium text-text-secondary">
      {label}
      {required && <span className="text-red-600"> *</span>}
    </label>
    {children}
    {error ? <div className="mt-1 text-xs text-red-600">{error}</div> : hint ? <div className="mt-1 text-xs text-text-muted">{hint}</div> : null}
  </div>
);

const Section = ({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) => (
  <section className="admin-card p-4 sm:p-6">
    <h2 className="text-base font-semibold text-text-secondary">{title}</h2>
    {subtitle && <p className="mb-3 mt-0.5 text-sm text-text-muted">{subtitle}</p>}
    <div className={subtitle ? "" : "mt-3"}>{children}</div>
  </section>
);

interface Props {
  mode: "create" | "edit";
  /** the order as GET /orders/:id returns it (edit only) */
  order?: any;
  /** reload the order (after a stale-edit conflict) */
  onReload?: () => void;
}

// ONE order form for Create Order and Edit Order, Website and third-party - the way the Product screen has one form for create
// and edit. What differs is decided by the platform: a Website order is priced by the server and holds Bikubuy stock; a
// third-party order records the platform's own figures and never touches stock. Order status and payment status are NOT here:
// they have their own actions in All Orders.
export default function OrderForm({ mode, order, onReload }: Props) {
  const router = useRouter();
  const access = useOrderAccess();
  const { hasPermission } = usePermissions();
  const original = useMemo<OrderFormValues>(() => (mode === "edit" ? formFromOrder(order) : emptyForm()), [mode, order]);
  const [values, setValues] = useState<OrderFormValues>(original);
  const [errors, setErrors] = useState<FormErrors>({});
  const [serverProblems, setServerProblems] = useState<string[]>([]);
  const [stale, setStale] = useState(false);
  const submitLock = useRef(false);

  // starting a website order as Confirmed needs the process permission; a starting Paid / Partly paid state needs a payment permission
  const canInitiallyConfirm = hasPermission("orders.process");
  const canSetInitialPayment = hasPermission("orders.update") || hasPermission("orders.deliver");

  const create = useCreateManagedOrder();
  const update = useUpdateManagedOrder(order?.id ?? "");
  const saving = create.isPending || update.isPending;

  // ---- what kind of order is this, and what may change
  const editKind = mode === "edit" ? orderKind(order) : null;
  const subject = mode === "edit"
    ? {
        kind: editKind as "WEBSITE" | "THIRD_PARTY",
        status: String(order?.status ?? ""),
        paymentStatus: String(order?.paymentStatus ?? ""),
        hasInvoice: !!order?.invoice,
        paymentCount: (order?.payments ?? []).length,
        sourcePlatform: order?.sourcePlatform ?? null,
      }
    : null;
  const choices = subject ? editPlatformChoices(subject) : createPlatformChoices();
  const converting = !!subject && isConversion(subject, values.sourcePlatform);
  // the kind the order has AFTER saving (a conversion makes it a website order)
  const afterKind: "WEBSITE" | "THIRD_PARTY" = mode === "create" ? (values.sourcePlatform === "BIKUBUY" ? "WEBSITE" : "THIRD_PARTY") : converting ? "WEBSITE" : (editKind as any);
  // validation / payload follow the kind the order HAS (a conversion is saved through the third-party rules, then switches)
  const formKind: "WEBSITE" | "THIRD_PARTY" = mode === "edit" ? (editKind as any) : afterKind;
  const websiteCreate = mode === "create" && afterKind === "WEBSITE";

  // 00G: the Super Admin override window is opened ONLY when the backend says so (GET /orders/:id/override/processing).
  const tokenRoleHint = useAdminRoleHint();
  const canEditPaymentMethod = tokenRoleHint === "SUPER_ADMIN" && hasPermission("orders.update");
  const overrideQ = useProcessingOverrideState(order?.id ?? "", mode === "edit" && shouldQueryOverride({ tokenRole: tokenRoleHint, orderDeleted: !!order?.deletedAt, canView: true }));
  const overrideUnlocked = mode === "edit" && (overrideEditUnlocked(readOverrideState(overrideQ.data), String(order?.status ?? "")) || (tokenRoleHint === "SUPER_ADMIN" && String(order?.status ?? "") === "PROCESSING"));
  const itemsLockReason = subject ? itemsEditBlocker({ ...subject, deleted: !!order?.deletedAt, overrideUnlocked }) : null;
  const canPrice = mode === "create" ? (formKind === "THIRD_PARTY" ? true : access.canEditPricing) : access.canEditPricing;
  const moneyLocked = !!itemsLockReason || (mode === "edit" && !access.canEditPricing);

  // ---- helpers
  const set = <K extends keyof OrderFormValues>(k: K, v: OrderFormValues[K]) => {
    setValues((prev) => ({ ...prev, [k]: v }));
    if (errors[k as string]) setErrors((e) => ({ ...e, [k as string]: "" }));
  };

  const platformsQ = useOrderPlatforms();
  const knownPlatforms: string[] = unwrapList(platformsQ.data).filter((p: any) => p.key !== "bikubuy").map((p: any) => p.name);

  const [customerSearch, setCustomerSearch] = useState("");
  const debouncedCustomer = useDebounce(customerSearch, 350);
  const customersQ = useCustomers({ search: debouncedCustomer || undefined, limit: 10 });
  const customers = unwrapList(customersQ.data);
  const zonesQ = useQuery({ queryKey: ["delivery-charge-zones"], queryFn: () => checkoutService.getDeliveryZones(), staleTime: 1000 * 60 * 5, enabled: formKind === "WEBSITE" });
  const zones: any[] = unwrapList(zonesQ.data);

  const baseTotals = computeFormTotals(values);
  // MP11: a storefront COD order's fee is 1% of its product price and the server recomputes it when items change (unless the
  // fee field is changed by hand), so the live summary shows that same figure instead of the stale stored one.
  const isCodFeeOrder = mode === "edit" && order?.feeKind === "COD";
  const feeFollowsItems = isCodFeeOrder && Math.round(Number(values.platformFee ?? 0) * 100) === Math.round(Number(order?.platformFee ?? 0) * 100);
  const liveFee = feeFollowsItems ? computeCodFee(baseTotals.subtotal) : baseTotals.platformFee;
  const totals = { ...baseTotals, platformFee: liveFee, total: Math.round((baseTotals.total - baseTotals.platformFee + liveFee) * 100) / 100 };
  const feeLabel = orderFeeLabel(mode === "edit" ? order?.feeKind : undefined);
  const websiteEstimate = formKind === "WEBSITE" && !(mode === "create" ? values.adjustPricing : true);

  const onPlatformChange = (v: string) => {
    setValues((prev) => ({
      ...prev,
      sourcePlatform: v,
      // the social channels name themselves; a typed name for another channel is kept
      sourceName: v === "BIKUBUY" ? "" : prev.sourceName && !(Object.values(CHANNEL_DEFAULT_NAME) as string[]).includes(prev.sourceName) ? prev.sourceName : CHANNEL_DEFAULT_NAME[v] ?? "",
      confirmConvertToWebsite: false,
    }));
    setErrors((e) => ({ ...e, sourcePlatform: "", sourceName: "" }));
  };

  // ---- submit
  const submit = async () => {
    if (submitLock.current || saving) return;
    const e = validateOrderForm(values, {
      mode,
      target: formKind,
      platformLocked: choices.locked,
      converting,
    });
    setErrors(e);
    setServerProblems([]);
    if (Object.keys(e).length) {
      notify.error("Please fix the highlighted fields");
      document.querySelector("[data-order-form-top]")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    submitLock.current = true;
    try {
      if (mode === "create") {
        const res = await create.mutateAsync(buildCreateBody(values));
        (res.manage?.warnings ?? []).forEach((w) => notify.warning(w));
        if (res.manage?.generatedPlatformOrderId) notify.info(`No platform order id was given, so CartStacks Scale recorded it as ${res.manage.generatedPlatformOrderId}.`);
        router.push(`/admin/sales/orders/${res.id}`);
      } else {
        const res = await update.mutateAsync(
          buildEditBody(values, { kind: formKind, platformLocked: choices.locked, expectedUpdatedAt: order?.updatedAt, original }),
        );
        router.push(`/admin/sales/orders/${res.id}`);
      }
    } catch (err) {
      const d = describeOrderApiError(err, mode === "create" ? "Could not create the order" : "Could not save the changes");
      setServerProblems(d.errors.length ? d.errors : [d.message]);
      setStale(d.code === "STALE_ORDER");
      const fieldErrors: FormErrors = {};
      d.errors.forEach((m) => {
        const f = fieldOfServerProblem(m);
        if (f && !fieldErrors[f]) fieldErrors[f] = m;
      });
      setErrors(fieldErrors);
      document.querySelector("[data-order-form-top]")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } finally {
      submitLock.current = false;
    }
  };

  const showName = formKind === "THIRD_PARTY" && !converting && !!values.sourcePlatform && values.sourcePlatform !== "BIKUBUY";
  const convBlocker = subject ? conversionBlocker(subject) : null;
  const title = mode === "create" ? "Create order" : `Save changes`;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]" data-order-form-top>
      <div className="space-y-4">
        {(serverProblems.length > 0 || stale) && (
          <Alert
            type="error"
            showIcon
            title={stale ? "This order was changed by someone else" : mode === "create" ? "The order was not created" : "The changes were not saved"}
            description={
              <div>
                <ul className="m-0 list-disc pl-5">
                  {serverProblems.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
                {stale && onReload && (
                  <Button className="mt-2" size="small" onClick={onReload}>
                    Reload the order
                  </Button>
                )}
              </div>
            }
          />
        )}
        {mode === "edit" && order?.deletedAt && <Alert type="warning" showIcon title="This order is deleted. Restore it from All Orders before editing." />}

        <Section title="1. Platform" subtitle="Where was this order placed?">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Platform" required error={errors.sourcePlatform} hint={choices.hint}>
              <Select
                className="w-full"
                value={values.sourcePlatform || undefined}
                placeholder="Choose the platform"
                disabled={choices.locked || saving}
                status={errors.sourcePlatform ? "error" : undefined}
                onChange={onPlatformChange}
                options={choices.options.map((o) => ({ value: o.value, label: o.label, disabled: o.disabled, title: o.reason }))}
                aria-label="Platform"
              />
            </Field>
            {showName && (
              <Field
                label="Platform name"
                required={needsPlatformName(values.sourcePlatform)}
                error={errors.sourceName}
                hint={needsPlatformName(values.sourcePlatform) ? "For example Daraz, Pickaboo or your own page name." : "Optional: defaults to the platform you chose."}
              >
                <AutoComplete
                  className="w-full"
                  value={values.sourceName}
                  onChange={(v) => set("sourceName", v)}
                  options={knownPlatforms.map((n) => ({ value: n }))}
                  disabled={choices.locked || saving}
                  status={errors.sourceName ? "error" : undefined}
                  placeholder={CHANNEL_DEFAULT_NAME[values.sourcePlatform] ?? "Platform name"}
                  maxLength={60}
                />
              </Field>
            )}
            {formKind === "THIRD_PARTY" && !converting && (
              <>
                <Field
                  label="Platform order ID"
                  error={errors.externalOrderId}
                  hint={mode === "create" ? "The order number on that platform. Leave empty if it has none: CartStacks Scale will generate one. The same ID can never be recorded twice." : "The platform order ID cannot be changed."}
                >
                  <Input
                    value={values.externalOrderId}
                    onChange={(e) => set("externalOrderId", e.target.value)}
                    disabled={mode === "edit" || saving}
                    maxLength={120}
                    placeholder="e.g. DRZ-100245"
                  />
                </Field>
                <Field label="Order link" error={errors.sourceUrl} hint="Optional link to the order, profile or post.">
                  <Input value={values.sourceUrl} onChange={(e) => set("sourceUrl", e.target.value)} disabled={saving} maxLength={500} placeholder="https://" />
                </Field>
              </>
            )}
          </div>
          {converting && (
            <Alert
              className="mt-4"
              type="warning"
              showIcon
              title="Convert to a website order"
              description={
                <div>
                  <p className="m-0">
                    The order becomes a CartStacks Scale website order. Its items are <b>deducted from website stock</b> (all or nothing: it fails if any item is short),
                    the platform link is removed, and it can never be moved to another platform again.
                  </p>
                  <Checkbox className="mt-2" checked={values.confirmConvertToWebsite} onChange={(e) => set("confirmConvertToWebsite", e.target.checked)}>
                    I understand and want to convert this order
                  </Checkbox>
                  {errors.confirmConvertToWebsite && <div className="text-xs text-red-600">{errors.confirmConvertToWebsite}</div>}
                </div>
              }
            />
          )}
          {mode === "edit" && !choices.locked && convBlocker && (
            <p className="mb-0 mt-3 text-xs text-text-muted">Converting to Website is not possible now: {convBlocker}.</p>
          )}
        </Section>

        <Section title="2. Customer and delivery address">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Customer name" required error={errors.customerName}>
              <Input value={values.customerName} onChange={(e) => set("customerName", e.target.value)} status={errors.customerName ? "error" : undefined} maxLength={120} disabled={saving} />
            </Field>
            <Field label="Phone" required error={errors.customerPhone}>
              <Input value={values.customerPhone} onChange={(e) => set("customerPhone", e.target.value)} status={errors.customerPhone ? "error" : undefined} maxLength={30} disabled={saving} placeholder="01712345678" />
            </Field>
            <Field label="E-mail" error={errors.customerEmail} hint="Optional.">
              <Input value={values.customerEmail} onChange={(e) => set("customerEmail", e.target.value)} status={errors.customerEmail ? "error" : undefined} maxLength={200} disabled={saving} />
            </Field>
            {websiteCreate && (
              <Field label="Link to a customer account" hint="Optional. Leave empty for a guest order.">
                <Select
                  allowClear
                  showSearch
                  filterOption={false}
                  className="w-full"
                  placeholder="Search a customer by name, phone or e-mail"
                  value={values.customerId || undefined}
                  onSearch={setCustomerSearch}
                  onChange={(v) => set("customerId", v ?? "")}
                  loading={customersQ.isFetching}
                  options={customers.map((c: any) => ({ value: c.id, label: `${c.name ?? c.fullName ?? c.email} · ${c.phone ?? c.email ?? ""}` }))}
                />
              </Field>
            )}
            <div className="md:col-span-2">
              <Field label="Full delivery address" required error={errors.shippingAddress}>
                <Input.TextArea rows={2} value={values.shippingAddress} onChange={(e) => set("shippingAddress", e.target.value)} status={errors.shippingAddress ? "error" : undefined} maxLength={500} showCount disabled={saving} />
              </Field>
            </div>
            {(["division", "district", "area", "postcode", "landmark"] as const).map((k) => (
              <Field key={k} label={k === "postcode" ? "Postcode" : k[0].toUpperCase() + k.slice(1)} error={errors[k]} hint={k === "division" ? "Optional structured details" : undefined}>
                <Input value={values[k]} onChange={(e) => set(k, e.target.value)} maxLength={100} disabled={saving} />
              </Field>
            ))}
          </div>
        </Section>

        <Section title="3. Items" subtitle={formKind === "THIRD_PARTY" ? "The products and the price the platform charged for each. Website stock is not changed." : "Prices come from your catalogue and the server calculates the totals. Stock is reserved for these items."}>
          <OrderItemsEditor
            lines={values.lines}
            onChange={(lines) => {
              setValues((p) => ({ ...p, lines }));
              if (errors.lines) setErrors((e) => ({ ...e, lines: "" }));
            }}
            errors={errors}
            kind={formKind}
            locked={!!itemsLockReason}
            lockedReason={itemsLockReason ?? undefined}
            canEditPrice={formKind === "THIRD_PARTY" ? !itemsLockReason && (mode === "create" || access.canEditPricing) : access.canEditPricing}
          />
          {mode === "edit" && !itemsLockReason && !access.canEditPricing && (
            <p className="mb-0 mt-2 text-xs text-text-muted">You can change quantities and products, but prices need the “orders.edit_pricing” permission.</p>
          )}
        </Section>

        <Section title="4. Amounts" subtitle={websiteEstimate ? "Delivery charge and discount are calculated by the server from the delivery zone and coupon." : "Amounts as charged on the platform."}>
          {websiteCreate && (
            <div className="mb-4 grid gap-4 md:grid-cols-2">
              <Field label="Delivery zone" hint="The delivery charge is quoted from this zone.">
                <Select
                  allowClear
                  className="w-full"
                  placeholder="Choose a delivery zone"
                  value={values.deliveryZoneId || undefined}
                  onChange={(v) => set("deliveryZoneId", v ?? "")}
                  loading={zonesQ.isFetching}
                  options={zones.map((z: any) => ({ value: z.id, label: z.zoneName ?? z.name }))}
                />
              </Field>
              <Field label="Coupon code" hint="Optional.">
                <Input value={values.couponCode} onChange={(e) => set("couponCode", e.target.value)} maxLength={64} />
              </Field>
              {access.canEditPricing && (
                <div className="md:col-span-2">
                  <Switch checked={values.adjustPricing} onChange={(v) => set("adjustPricing", v)} /> <span className="ml-2 text-sm">Set discount, delivery charge and platform fee manually</span>
                </div>
              )}
            </div>
          )}
          {mode === "edit" && formKind === "WEBSITE" && (
            <div className="mb-4 max-w-sm">
              <Field label="Delivery zone" hint="Changing the zone re-quotes the delivery charge unless you type one below.">
                <Select
                  allowClear
                  className="w-full"
                  value={values.deliveryZoneId || undefined}
                  onChange={(v) => set("deliveryZoneId", v ?? "")}
                  disabled={moneyLocked}
                  options={zones.map((z: any) => ({ value: z.id, label: z.zoneName ?? z.name }))}
                />
              </Field>
            </div>
          )}
          {(!websiteCreate || values.adjustPricing) && (
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Discount" error={errors.discountAmount}>
                <InputNumber className="w-full" min={0} precision={2} prefix="৳" value={values.discountAmount ?? undefined} disabled={moneyLocked || saving} onChange={(v) => set("discountAmount", v === null || v === undefined ? null : Number(v))} status={errors.discountAmount ? "error" : undefined} />
              </Field>
              <Field label="Delivery charge" error={errors.deliveryCharge}>
                <InputNumber className="w-full" min={0} precision={2} prefix="৳" value={values.deliveryCharge ?? undefined} disabled={moneyLocked || saving} onChange={(v) => set("deliveryCharge", v === null || v === undefined ? null : Number(v))} status={errors.deliveryCharge ? "error" : undefined} />
              </Field>
              <Field label={feeLabel} error={errors.platformFee} hint={isCodFeeOrder ? "1% of the product price; follows the items unless you change it here." : "Fee charged to the customer by the platform."}>
                <InputNumber className="w-full" min={0} precision={2} prefix="৳" value={values.platformFee ?? undefined} disabled={moneyLocked || saving} onChange={(v) => set("platformFee", v === null || v === undefined ? null : Number(v))} status={errors.platformFee ? "error" : undefined} />
              </Field>
            </div>
          )}
          {mode === "edit" && !itemsLockReason && !access.canEditPricing && <p className="mb-0 mt-2 text-xs text-text-muted">Changing amounts needs the “orders.edit_pricing” permission.</p>}
        </Section>

        <Section title="5. Payment and status information">
          {mode === "edit" && formKind === "WEBSITE" && canEditPaymentMethod && (
            <div className="mb-4 max-w-md">
              <Field label="Payment method" error={errors.paymentMethod} hint="Changing the payment method does not record a payment. Existing payment history is retained.">
                <Select value={values.paymentMethod.toLowerCase()} options={[{ value: "cod", label: "COD" }, { value: "bkash", label: "bKash" }, { value: "nagad", label: "Nagad" }, { value: "bank", label: "Bank" }]} onChange={(v) => set("paymentMethod", v)} disabled={saving} />
              </Field>
            </div>
          )}
          {formKind === "THIRD_PARTY" && !converting ? (
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Payment method" error={errors.paymentMethod} hint={mode === "edit" && !canEditPaymentMethod ? "Only a Super Admin with orders.update can change the payment method." : "What the customer used, e.g. bKash or Cash on delivery."}>
                <Input value={values.paymentMethod} onChange={(e) => set("paymentMethod", e.target.value)} maxLength={40} disabled={saving || (mode === "edit" && !canEditPaymentMethod)} />
              </Field>
              <Field label="Status on the platform" error={errors.externalStatus} hint="For reference only; the website's own status is separate.">
                <Input value={values.externalStatus} onChange={(e) => set("externalStatus", e.target.value)} maxLength={60} disabled={saving} />
              </Field>
              <Field label="Payment on the platform" error={errors.externalPaymentStatus} hint="For reference only.">
                <Input value={values.externalPaymentStatus} onChange={(e) => set("externalPaymentStatus", e.target.value)} maxLength={60} disabled={saving} />
              </Field>
            </div>
          ) : websiteCreate ? (
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Starting order status">
                <Radio.Group value={values.initialStatus} onChange={(e) => set("initialStatus", e.target.value)}>
                  <Radio value="PENDING">Pending</Radio>
                  <Radio value="CONFIRMED" disabled={!canInitiallyConfirm}>Confirmed</Radio>
                </Radio.Group>
              </Field>
              <Field label="Payment received" hint={values.initialPaymentStatus === "PAID" ? "The order is recorded as paid when created." : canSetInitialPayment ? "Cash on delivery by default." : "Cash on delivery. Recording a payment needs the payment permission."}>
                <Radio.Group value={values.initialPaymentStatus} onChange={(e) => set("initialPaymentStatus", e.target.value)}>
                  <Radio value="UNPAID">Unpaid</Radio>
                  <Radio value="PARTIALLY_PAID" disabled={!canSetInitialPayment}>Partly paid</Radio>
                  <Radio value="PAID" disabled={!canSetInitialPayment}>Paid</Radio>
                </Radio.Group>
              </Field>
              {values.initialPaymentStatus === "PARTIALLY_PAID" && (
                <Field label="Amount received" required error={errors.paymentAmount}>
                  <InputNumber className="w-full" min={0.01} precision={2} prefix="৳" value={values.paymentAmount ?? undefined} onChange={(v) => set("paymentAmount", v === null || v === undefined ? null : Number(v))} />
                </Field>
              )}
              <Field label="Order number">
                <Radio.Group value={values.orderNumberMode} onChange={(e) => set("orderNumberMode", e.target.value)}>
                  <Radio value="AUTO">Automatic</Radio>
                  <Radio value="MANUAL">Type my own</Radio>
                </Radio.Group>
              </Field>
              {values.orderNumberMode === "MANUAL" && (
                <Field label="Your order number" required error={errors.manualOrderNumber}>
                  <Input value={values.manualOrderNumber} onChange={(e) => set("manualOrderNumber", e.target.value)} maxLength={64} />
                </Field>
              )}
            </div>
          ) : (
            <p className="m-0 text-sm text-text-muted">
              The order status and payment status are not edited here. Use <b>Update status</b> and <b>Update payment</b> on the order in{" "}
              <Link href="/admin/sales/orders" className="underline">
                All Orders
              </Link>
              , so stock, invoices and payment records stay correct.
            </p>
          )}
        </Section>
      </div>

      <aside className="lg:sticky lg:top-4 lg:self-start">
        <div className="admin-card space-y-3 p-4 sm:p-6">
          <h2 className="m-0 text-base font-semibold text-text-secondary">Order summary</h2>
          {mode === "edit" && order && (
            <div className="text-sm text-text-muted">
              Order <b>{order.orderNumber}</b>
            </div>
          )}
          <dl className="m-0 space-y-1 text-sm">
            <div className="flex justify-between">
              <dt>Items</dt>
              <dd className="m-0">{taka(totals.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Discount</dt>
              <dd className="m-0">− {taka(totals.discount)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Delivery</dt>
              <dd className="m-0">{taka(totals.delivery)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>{feeLabel}</dt>
              <dd className="m-0">{taka(totals.platformFee)}</dd>
            </div>
            <div className="flex justify-between border-t pt-2 text-base font-semibold">
              <dt>Total</dt>
              <dd className="m-0">{taka(totals.total)}</dd>
            </div>
          </dl>
          {websiteEstimate && <p className="m-0 text-xs text-text-muted">An estimate: the server calculates the final delivery charge, discount and total when you save.</p>}
          <Button type="primary" block size="large" loading={saving} onClick={submit} disabled={mode === "edit" && !!order?.deletedAt}>
            {title}
          </Button>
          <Button block onClick={() => router.push(mode === "edit" && order?.id ? `/admin/sales/orders/${order.id}` : "/admin/sales/orders")} disabled={saving}>
            Cancel
          </Button>
        </div>
      </aside>
    </div>
  );
}
