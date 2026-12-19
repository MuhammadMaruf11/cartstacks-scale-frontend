"use client";

// Mini Phase 08 - All Products filters. Presentational + local draft state only: it never fetches and never touches the router;
// the host (categories/_components ProductComp) turns `onApply` into ONE URL navigation, so there is exactly one products request
// per applied change. The same <FilterForm> backs the desktop sidebar panel and the mobile drawer / bottom sheet.

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { BsFunnel, BsX } from "react-icons/bs";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import {
  type CategoryOption,
  type ProductFilters,
  cleanDraft,
  countActiveFilters,
  priceLabel,
  validateFilters,
  withoutFilter,
} from "@/lib/productFilters";

export interface BrandOption {
  id: string;
  name: string;
}

interface SharedProps {
  applied: ProductFilters;
  categories: CategoryOption[];
  brands: BrandOption[];
  /** Brand list could not be loaded - the rest of the filters keep working. */
  brandsFailed?: boolean;
  onApply: (filters: ProductFilters) => void;
  pending?: boolean;
}

const field =
  "w-full rounded-lg border border-border-subtle bg-white px-3 py-2.5 text-sm text-secondary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary";
const primaryBtn =
  "flex-1 rounded-lg bg-secondary px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60";
const ghostBtn =
  "flex-1 rounded-lg border border-border-subtle bg-white px-4 py-2.5 text-sm font-semibold text-secondary transition hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50";

/** Draft state shared by the panel and the drawer. The draft follows the applied (URL) filters whenever those change. */
function useDraft(applied: ProductFilters) {
  const appliedKey = JSON.stringify(cleanDraft(applied));
  const [syncedKey, setSyncedKey] = useState(appliedKey);
  const [draft, setDraft] = useState<ProductFilters>(applied);
  const [showErrors, setShowErrors] = useState(false);
  if (syncedKey !== appliedKey) {
    setSyncedKey(appliedKey);
    setDraft(applied);
    setShowErrors(false);
  }
  return { draft, setDraft, showErrors, setShowErrors };
}

function FilterForm({
  idPrefix,
  draft,
  setDraft,
  categories,
  brands,
  brandsFailed,
  errors,
}: {
  idPrefix: string;
  draft: ProductFilters;
  setDraft: (f: ProductFilters) => void;
  categories: CategoryOption[];
  brands: BrandOption[];
  brandsFailed?: boolean;
  errors: { minPrice?: string; maxPrice?: string };
}) {
  const set = (patch: Partial<ProductFilters>) => setDraft({ ...draft, ...patch });
  const hasUnknownBrand = !!draft.brandId && !brands.some((b) => b.id === draft.brandId);
  const hasUnknownCategory = !!draft.categoryId && !categories.some((c) => c.id === draft.categoryId);
  const label = "mb-1.5 block text-xs font-bold uppercase tracking-wide text-secondary";

  return (
    <div className="space-y-5">
      <div>
        <label htmlFor={`${idPrefix}-category`} className={label}>
          Category
        </label>
        <select
          id={`${idPrefix}-category`}
          className={field}
          value={draft.categoryId ?? ""}
          onChange={(e) => set({ categoryId: e.target.value || undefined })}
        >
          <option value="">All categories</option>
          {hasUnknownCategory && <option value={draft.categoryId}>Selected category</option>}
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend className={label}>Price range</legend>
        <div className="flex items-start gap-2">
          {(["minPrice", "maxPrice"] as const).map((k) => (
            <div key={k} className="min-w-0 flex-1">
              <input
                id={`${idPrefix}-${k}`}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder={k === "minPrice" ? "Min" : "Max"}
                aria-label={k === "minPrice" ? "Minimum price" : "Maximum price"}
                aria-invalid={errors[k] ? true : undefined}
                aria-describedby={errors[k] ? `${idPrefix}-${k}-err` : undefined}
                className={`${field} ${errors[k] ? "border-red-400" : ""}`}
                value={draft[k] ?? ""}
                onChange={(e) => set({ [k]: e.target.value.trim() || undefined })}
              />
              {errors[k] && (
                <p id={`${idPrefix}-${k}-err`} role="alert" className="mt-1 text-xs text-red-600">
                  {errors[k]}
                </p>
              )}
            </div>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor={`${idPrefix}-brand`} className={label}>
          Brand
        </label>
        <select
          id={`${idPrefix}-brand`}
          className={field}
          value={draft.brandId ?? ""}
          onChange={(e) => set({ brandId: e.target.value || undefined })}
        >
          <option value="">All brands</option>
          {hasUnknownBrand && <option value={draft.brandId}>Selected brand</option>}
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        {brandsFailed && (
          <p role="status" className="mt-1 text-xs text-amber-700">
            Brands couldn&apos;t be loaded right now. Other filters still work.
          </p>
        )}
      </div>

      <fieldset>
        <legend className={label}>Availability</legend>
      <div className="space-y-1.5 text-sm text-secondary">
          {[
            { v: undefined, t: "Any" },
            { v: "in_stock" as const, t: "In stock" },
            { v: "out_of_stock" as const, t: "Out of stock" },
          ].map((o) => (
            <label key={o.t} className="flex cursor-pointer items-center gap-2 py-0.5">
              <input
                type="radio"
                name={`${idPrefix}-stock`}
                checked={(draft.stockStatus ?? undefined) === o.v}
                onChange={() => set({ stockStatus: o.v })}
                className="h-4 w-4 accent-secondary focus-visible:outline-2 focus-visible:outline-primary"
              />
              {o.t}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

function FilterActions({
  onApply,
  onClear,
  pending,
  canClear,
}: {
  onApply: () => void;
  onClear: () => void;
  pending?: boolean;
  canClear: boolean;
}) {
  return (
    <div className="flex gap-3">
      <button type="button" onClick={onClear} disabled={!canClear || pending} className={ghostBtn}>
        Clear all
      </button>
      <button type="button" onClick={onApply} disabled={pending} className={primaryBtn}>
        {pending ? "Applying…" : "Apply"}
      </button>
    </div>
  );
}

/** Desktop sidebar panel (hidden below md). */
export function DesktopFilterPanel(props: SharedProps) {
  const { applied, categories, brands, brandsFailed, onApply, pending } = props;
  const { draft, setDraft, showErrors, setShowErrors } = useDraft(applied);
  const uid = useId();
  const errors = validateFilters(draft);
  const count = countActiveFilters(applied);
  const hasErrors = !!(errors.minPrice || errors.maxPrice);

  const apply = () => {
    if (hasErrors) return setShowErrors(true);
    onApply(cleanDraft(draft));
  };
  const clear = () => {
    setDraft({});
    setShowErrors(false);
    onApply({});
  };

  return (
    <section aria-label="Product filters" data-testid="desktop-filters" className="hidden md:block">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-secondary">
        Filters
        {count > 0 && (
          <span data-testid="desktop-filter-count" className="rounded-full bg-primary px-2 py-0.5 text-xs text-white">
            {count}
          </span>
        )}
      </h2>
      <FilterForm
        idPrefix={`d${uid}`}
        draft={draft}
        setDraft={setDraft}
        categories={categories}
        brands={brands}
        brandsFailed={brandsFailed}
        errors={showErrors ? errors : {}}
      />
      <div className="mt-5">
        <FilterActions onApply={apply} onClear={clear} pending={pending} canClear={count > 0 || countActiveFilters(draft) > 0} />
      </div>
    </section>
  );
}

/** Mobile trigger + side drawer (bottom sheet on phones, right-hand drawer from sm up). Hidden from md up. */
export function MobileFilterDrawer(props: SharedProps) {
  const { applied, categories, brands, brandsFailed, onApply, pending } = props;
  const [open, setOpen] = useState(false);
  const { draft, setDraft, showErrors, setShowErrors } = useDraft(applied);
  const uid = useId();
  const titleId = `${uid}-title`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  useBodyScrollLock(open);

  const errors = validateFilters(draft);
  const hasErrors = !!(errors.minPrice || errors.maxPrice);
  const count = countActiveFilters(applied);

  const close = useCallback(() => setOpen(false), []);

  // Focus: into the drawer on open, back to the trigger on close.
  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      closeRef.current?.focus();
    } else if (wasOpen.current) {
      wasOpen.current = false;
      triggerRef.current?.focus();
    }
  }, [open]);

  // Escape closes; Tab is kept inside the drawer.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), select:not([disabled])"),
      );
      if (items.length === 0) return;
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && active === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && active === lastEl) {
        e.preventDefault();
        firstEl.focus();
      } else if (!panelRef.current.contains(active)) {
        e.preventDefault();
        firstEl.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  const apply = () => {
    if (hasErrors) return setShowErrors(true);
    onApply(cleanDraft(draft));
    close();
  };
  const clear = () => {
    setDraft({});
    setShowErrors(false);
    onApply({});
    close();
  };

  return (
    <div className="md:hidden">
      <button
        ref={triggerRef}
        type="button"
        data-testid="mobile-filter-button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="relative flex items-center gap-2 rounded-lg border border-border-subtle bg-white px-3 py-1.5 text-sm font-semibold text-secondary transition hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <BsFunnel aria-hidden="true" size={16} />
        <span>Filters</span>
        {count > 0 && (
          <span
            data-testid="mobile-filter-count"
            aria-label={`${count} active ${count === 1 ? "filter" : "filters"}`}
            className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-white"
          >
            {count}
          </span>
        )}
      </button>

      <div
        data-testid="filter-drawer-root"
        data-open={open ? "true" : "false"}
        // closed => not focusable / not announced. Opening is instant (so focus can move in at once); on close, visibility is
        // transitioned so it only flips to hidden after the slide-out has finished.
        inert={!open}
        className={`fixed inset-0 z-[70] ${open ? "visible" : "invisible transition-[visibility] duration-300"}`}
      >
        <div
          data-testid="filter-backdrop"
          aria-hidden="true"
          onClick={close}
          className={`absolute inset-0 bg-black/50 transition-opacity duration-300 motion-reduce:transition-none ${open ? "opacity-100" : "opacity-0"}`}
        />
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          data-testid="filter-drawer"
          className={`storefront-filter-drawer-panel absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-3xl border border-border-subtle bg-white shadow-2xl transition-transform duration-300 ease-out motion-reduce:transition-none sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-96 sm:rounded-l-2xl sm:rounded-tr-none ${
            open ? "translate-x-0 translate-y-0" : "translate-y-full sm:translate-x-full sm:translate-y-0"
          }`}
        >
          <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
            <h2 id={titleId} className="text-base font-bold text-secondary">
              Filters{count > 0 ? ` (${count})` : ""}
            </h2>
            <button
              ref={closeRef}
              type="button"
              data-testid="filter-close"
              aria-label="Close filters"
              onClick={close}
              className="rounded-md p-2 text-secondary hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary"
            >
              <BsX size={22} aria-hidden="true" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">
            <FilterForm
              idPrefix={`m${uid}`}
              draft={draft}
              setDraft={setDraft}
              categories={categories}
              brands={brands}
              brandsFailed={brandsFailed}
              errors={showErrors ? errors : {}}
            />
          </div>
          <div className="storefront-filter-drawer-surface border-t border-border-subtle bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <FilterActions onApply={apply} onClear={clear} pending={pending} canClear={count > 0 || countActiveFilters(draft) > 0} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Removable chips for the applied filters (visible on every screen size). */
export function ActiveFilterChips({
  applied,
  categories,
  brands,
  onApply,
}: Pick<SharedProps, "applied" | "categories" | "brands" | "onApply">) {
  const chips: { key: "categoryId" | "brandId" | "price" | "stockStatus"; text: string }[] = [];
  if (applied.categoryId) chips.push({ key: "categoryId", text: categories.find((c) => c.id === applied.categoryId)?.label.replace(/^(– )+/, "") ?? "Category" });
  if (applied.brandId) chips.push({ key: "brandId", text: brands.find((b) => b.id === applied.brandId)?.name ?? "Brand" });
  const price = priceLabel(applied);
  if (price) chips.push({ key: "price", text: price });
  if (applied.stockStatus) chips.push({ key: "stockStatus", text: applied.stockStatus === "in_stock" ? "In stock" : "Out of stock" });
  if (chips.length === 0) return null;
  return (
    <ul data-testid="active-filter-chips" aria-label="Applied filters" className="mb-4 flex flex-wrap items-center gap-2">
      {chips.map((c) => (
        <li key={c.key}>
          <button
            type="button"
            onClick={() => onApply(withoutFilter(applied, c.key))}
            aria-label={`Remove filter: ${c.text}`}
            className="flex items-center gap-1 rounded-full border border-border-subtle bg-white px-3 py-1 text-xs font-medium text-secondary hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary"
          >
            {c.text}
            <BsX aria-hidden="true" size={14} />
          </button>
        </li>
      ))}
      <li>
        <button type="button" onClick={() => onApply({})} className="text-xs font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-primary">
          Clear all
        </button>
      </li>
    </ul>
  );
}
