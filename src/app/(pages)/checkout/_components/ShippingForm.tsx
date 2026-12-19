/* eslint-disable react-hooks/incompatible-library */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/exhaustive-deps */
"use client";
import { formatDeliveryEstimate } from "@/lib/deliveryEstimate";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Spin } from "antd";
import FormTextInput from "@/components/ui/FormTextInput";
import { checkoutSchemaWithName, CheckoutFormData } from "./index.schema";
import { splitCustomerName } from "@/lib/checkoutPricing";
import { checkoutService, CheckoutQuote } from "@/services/checkoutService";
import BdAddressFields from "@/components/common/BdAddressFields";
import { classifyCodDeliveryCategory, sanitizeSelection, validateAddressSelection, zonesForCodCategory, type AddressSelection } from "@/lib/bdAddress";

interface ShippingFormItem {
  productId?: string;
  productVariationId?: string;
  quantity: number;
}

interface DeliveryZone {
  id: string;
  zoneName: string;
  charge: number;
  division?: string | null;
  district?: string | null;
  isDhaka: boolean;
  minDeliveryDays?: number | null;
  maxDeliveryDays?: number | null;
}

const COD_PAYMENT_METHODS = [{ id: "cod", name: "Cash on Delivery" }];

interface ShippingFormProps {
  items: ShippingFormItem[];
  onSubmit: (data: CheckoutFormData) => void;
  // Receives the server quote for the current cart/zone/coupon, or null when
  // there is none (no zone yet, or the server could not price the cart).
  onQuoteChange: (quote: CheckoutQuote | null) => void;
  // Applied coupon code (if any) so the quote includes it, as the order will.
  couponCode?: string | null;
  isSubmitting?: boolean;
  // Logged-in customer's saved profile (name/phone/email/address). Used only
  // to prefill the form once — the fields stay fully editable afterwards and
  // editing them here never writes back to the saved profile; that only
  // happens from the account page's own profile form.
  defaultProfile?: {
    name?: string;
    phone?: string;
    email?: string;
    address?: string;
    // Mini Phase 12: saved Division / District / Thana ids (null/absent on legacy profiles)
    addressDivisionId?: string | null;
    addressDistrictId?: string | null;
    addressThanaId?: string | null;
  } | null;
  // Optional (Phase 10B): reports the few form values incomplete-checkout tracking needs. Never card/payment data.
  onFormChange?: (v: { email: string; phone: string; deliveryZoneId: string; paymentMethodId: string }) => void;
}

export default function ShippingForm({
  items,
  onSubmit,
  onQuoteChange,
  couponCode,
  isSubmitting,
  defaultProfile,
  onFormChange,
}: ShippingFormProps) {
  const { data, isLoading } = useQuery({
    queryKey: ["delivery-charge-zones"],
    queryFn: () => checkoutService.getDeliveryZones(),
    // short, so an admin changing a zone's estimate/charge shows up quickly
    staleTime: 1000 * 60,
  });

  const zones: DeliveryZone[] = data?.data?.data ?? data?.data ?? [];

  // Delivery zones remain admin-configured rows. The validated address selects a unique zone by its existing isDhaka flag.

  // V1 checkout supports COD only; gateway settings must not expose unintegrated methods.
  const paymentMethods: { id: string; name: string }[] = COD_PAYMENT_METHODS;

  const [savedAreaNotice, setSavedAreaNotice] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    watch,
    setValue,
    getValues,
    formState: { errors, isSubmitted },
  } = useForm<CheckoutFormData>({
    resolver: zodResolver(checkoutSchemaWithName),
    defaultValues: {
      firstName: "",
      lastName: "",
      address: "",
      divisionId: "",
      districtId: "",
      thanaId: "",
      phone: "",
      email: "",
      deliveryZoneId: "",
      paymentMethodId: "",
    },
  });

  // Prefill from the customer's saved profile once it loads — a one-time
  // default, not a binding: the customer can still freely edit any of these
  // fields for this order without touching their saved profile.
  useEffect(() => {
    if (defaultProfile) {
      if (defaultProfile.name) {
        // the saved profile keeps one name; split it for the two inputs (still editable, never written back)
        const { firstName, lastName } = splitCustomerName(defaultProfile.name);
        setValue("firstName", firstName);
        setValue("lastName", lastName);
      }
      if (defaultProfile.phone) setValue("phone", defaultProfile.phone);
      if (defaultProfile.email) setValue("email", defaultProfile.email);
      if (defaultProfile.address) setValue("address", defaultProfile.address);
      // Saved Division/District/Thana: loaded only when valid and only if the customer has not already picked something.
      // A legacy profile (free-text address only) simply leaves the dropdowns empty; stale/mismatched ids keep the longest
      // valid part and show a note. Nothing is written back to the profile from here.
      const saved = sanitizeSelection({
        divisionId: defaultProfile.addressDivisionId,
        districtId: defaultProfile.addressDistrictId,
        thanaId: defaultProfile.addressThanaId,
      });
      if (!getValues("divisionId") && saved.selection.divisionId) {
        setValue("divisionId", saved.selection.divisionId);
        setValue("districtId", saved.selection.districtId ?? "");
        setValue("thanaId", saved.selection.thanaId ?? "");
      }
      setSavedAreaNotice(saved.dropped ? "Part of your saved area could not be matched. Please check Division, District and Thana/Upazila." : null);
    }
  }, [defaultProfile]);

  const selection: AddressSelection = {
    divisionId: watch("divisionId") || undefined,
    districtId: watch("districtId") || undefined,
    thanaId: watch("thanaId") || undefined,
  };
  const deliveryCategory = classifyCodDeliveryCategory(selection);
  const visibleZones = useMemo(
    () => deliveryCategory ? zonesForCodCategory(zones, deliveryCategory === "INSIDE_DHAKA") : [],
    [zones, deliveryCategory],
  );
  const selectedZoneId = watch("deliveryZoneId");
  const selectedPaymentId = watch("paymentMethodId");
  const watchedEmail = watch("email");
  const watchedPhone = watch("phone");
  useEffect(() => {
    onFormChange?.({ email: watchedEmail ?? "", phone: watchedPhone ?? "", deliveryZoneId: selectedZoneId ?? "", paymentMethodId: selectedPaymentId ?? "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedEmail, watchedPhone, selectedZoneId, selectedPaymentId]);
  // Estimate comes from the unique address-derived admin-configured zone.
  const estimate = formatDeliveryEstimate(zones.find((z) => z.id === selectedZoneId));

  // NO-AUTOMATIC-ZONE-SELECTION FIX (see emergency audit, Part 22): this
  // used to default to `zones[0]` whenever there was no division/district
  // hierarchy in play — still an arbitrary, unrequested selection made for
  // the customer. Part 22 is explicit that this must never happen, in
  // either the hierarchy or flat-list case. The zod schema already
  // requires `deliveryZoneId` to be non-empty before submit, so the
  // customer must make an explicit choice either way.

  // Narrowing the division/district resets a zone selection that no longer
  // matches, and auto-selects the single remaining zone once the customer
  // has narrowed down to exactly one — otherwise leaves the choice to them.
  useEffect(() => {
    setValue("deliveryZoneId", visibleZones.length === 1 ? visibleZones[0].id : "");
  }, [visibleZones, setValue]);

  // The backend prices the order. This asks it for the same figures the final
  // order will use (delivery charge incl. weight tiers and rules, COD
  // fee, coupon) — only item ids/quantities, the zone and the coupon code are
  // sent, so the preview and the placed order cannot drift apart. Re-runs
  // when the zone, cart lines/quantities or coupon change. Per-customer data:
  // kept in this component's query cache only, never shared.
  const quoteItems = useMemo(
    () =>
      items
        .filter((i) => i.productId)
        .map((i) => ({
          productId: i.productId!,
          productVariationId: i.productVariationId,
          quantity: i.quantity,
        })),
    [items],
  );
  const {
    data: quoteData,
    isFetching: isCalculating,
    error: quoteError,
  } = useQuery({
    queryKey: ["checkout-quote", selectedZoneId, couponCode ?? null, quoteItems, selection.divisionId, selection.districtId, selection.thanaId],
    queryFn: () =>
      checkoutService.quote({
        items: quoteItems,
        deliveryZoneId: selectedZoneId,
        address: {
          divisionId: selection.divisionId!,
          districtId: selection.districtId!,
          thanaId: selection.thanaId!,
        },
        ...(couponCode && { couponCode }),
      }),
    enabled: !!selectedZoneId && quoteItems.length > 0 && validateAddressSelection(selection, { requireAll: true }).ok,
    staleTime: 0,
    retry: false,
  });

  useEffect(() => {
    if (!selectedZoneId || quoteItems.length === 0 || !validateAddressSelection(selection, { requireAll: true }).ok || quoteError || isCalculating) {
      onQuoteChange(null);
    } else if (quoteData) {
      onQuoteChange(quoteData);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteData, quoteError, selectedZoneId, quoteItems.length, isCalculating, selection.divisionId, selection.districtId, selection.thanaId]);

  const quoteErrorMessage = quoteError
    ? (() => {
        const m = (quoteError as { response?: { data?: { message?: string | string[] } } }).response?.data?.message;
        return (Array.isArray(m) ? m[0] : m) || "Could not calculate the delivery charge.";
      })()
    : null;

  // Default to the only/first configured payment method — if just one is
  // enabled (e.g. COD), it's selected automatically rather than shown as a
  // hardcoded radio.
  useEffect(() => {
    if (paymentMethods.length > 0 && !selectedPaymentId) {
      setValue("paymentMethodId", paymentMethods[0].id);
    }
  }, [paymentMethods]);

  // MINI PHASE 11 - responsive layout. One shared grid: a single column on phones (< 640px) and two columns from the `sm`
  // breakpoint up (tablets, desktops). `sm:col-span-2` makes a field use the whole row. Every field is a Form.Item with the same
  // label / help / spacing, so labels, required asterisks and validation messages line up everywhere.
  const GRID = "grid grid-cols-1 sm:grid-cols-2 gap-x-4";
  const FULL = "sm:col-span-2";

  const onAddressChange = (next: AddressSelection) => {
    // the component already cleared every dependent level; mirror the whole selection into the form
    const opts = { shouldDirty: true, shouldValidate: isSubmitted };
    setValue("divisionId", next.divisionId ?? "", opts);
    setValue("districtId", next.districtId ?? "", opts);
    setValue("thanaId", next.thanaId ?? "", opts);
    setSavedAreaNotice(null);
    // a zone picked under the old division/district is dropped by the effect above once it is no longer visible
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" data-testid="checkout-form">
      {/* Contact: First | Last on one row (wide), Phone and Email each on a full row */}
      <div className={GRID} data-testid="checkout-grid-contact">
        <FormTextInput name="firstName" control={control as any} label="First Name" required error={errors.firstName} />
        <FormTextInput name="lastName" control={control as any} label="Last Name (optional)" error={errors.lastName} />
        <FormTextInput name="phone" control={control as any} label="Phone Number" required className={FULL} error={errors.phone} />
        <FormTextInput name="email" control={control as any} label="Email (optional)" className={FULL} error={errors.email} />
      </div>

      {/* Delivery address (Mini Phase 12): Division | District on one row, Thana/Upazila below (all one column on phones),
          then the separate full Address field. The same BdAddressFields component is used on the Profile page. */}
      <div data-testid="checkout-grid-address">
        <BdAddressFields
          idPrefix="checkout-address"
          value={selection}
          onChange={onAddressChange}
          notice={savedAreaNotice}
          errors={{
            division: errors.divisionId?.message,
            district: errors.districtId?.message,
            thana: errors.thanaId?.message,
          }}
        />
        <div className={GRID}>
          <FormTextInput name="address" control={control as any} label="Address" required className={FULL} error={errors.address} />
        </div>
      </div>

      {isLoading ? null : zones.length > 0 ? (
        <div className="space-y-2">
          {visibleZones.length === 1 ? (
            <p className="text-sm text-text-muted" data-testid="delivery-zone-readonly">
              Delivery type: <strong>{deliveryCategory === "INSIDE_DHAKA" ? "Inside Dhaka" : "Outside Dhaka"}</strong>
            </p>
          ) : (
            <p className="text-sm text-slate-500" data-testid="zone-hint" role="status">
              {!deliveryCategory ? "Select a complete valid delivery address to determine the delivery type." : visibleZones.length === 0 ? "No active delivery zone is configured for this address type. Please contact support." : "Multiple delivery zones are configured for this address type. Please contact support."}
            </p>
          )}
          {estimate && (
            <p className="text-sm text-slate-600" data-testid="delivery-estimate">
              Estimated delivery: <span className="font-semibold">{estimate}</span>
            </p>
          )}
          {isCalculating && <Spin size="small" />}
          {quoteErrorMessage && (
            <p role="alert" className="text-sm text-red-500">
              {quoteErrorMessage}
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm text-red-500">No delivery areas are configured yet. Please contact support.</p>
      )}

      <div className="border-t pt-4 mt-4 border-border-subtle">
        <h3 className="font-bold mb-3">Payment Options</h3>
        {paymentMethods.length > 0 ? (
          <div className="space-y-2">
            {paymentMethods.map((method) => (
              <label
                key={method.id}
              className="rounded-xl border border-border-subtle bg-surface-bg p-4 flex items-center gap-3 cursor-pointer transition-colors hover:border-primary/50"
              >
                <input
                  type="radio"
                  checked={selectedPaymentId === method.id}
                  onChange={() => setValue("paymentMethodId", method.id)}
                  className="cursor-pointer"
                />
                <span className="font-medium">{method.name}</span>
              </label>
            ))}
          </div>
        ) : (
          <p className="text-sm text-red-500">
            No payment methods are configured yet. Please contact support.
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-xl bg-primary py-3.5 font-semibold text-white shadow-xs transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSubmitting ? "Placing Order..." : "Place Order"}
      </button>
    </form>
  );
}
