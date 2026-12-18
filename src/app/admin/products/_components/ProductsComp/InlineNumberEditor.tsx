"use client";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { HiCheck, HiOutlinePencilSquare, HiXMark } from "react-icons/hi2";
import { useInlineEditor } from "@/hooks/useInlineEditor";
import { useInlineProductSave } from "@/hooks/useInlineProductSave";
import type { InlineKind } from "@/lib/inlineProductEdit";

// Mini Phase 10 - one inline editor (display + pencil -> input + Save / Cancel). Rendered ONLY when the person has the permissions
// the server requires (canEdit), otherwise it is just `children` - no pencil, no input. Each instance saves independently.
export default function InlineNumberEditor({
  kind,
  productId,
  variationId,
  current,
  label,
  canEdit,
  children,
}: {
  kind: InlineKind;
  productId: string;
  variationId: string;
  current: number;
  label: string;
  canEdit: boolean;
  children: ReactNode;
}) {
  const { save, applyProduct } = useInlineProductSave(kind, productId, variationId);
  const ed = useInlineEditor({ kind, current, save, onServerProduct: applyProduct });
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (!ed.savedAt) return;
    setFlash(true);
    const t = setTimeout(() => setFlash(false), 2500);
    return () => clearTimeout(t);
  }, [ed.savedAt]);

  if (!canEdit) return <>{children}</>;
  const id = `inline-${kind}-${variationId}`;
  return (
    <div className="inline-flex max-w-full flex-wrap items-center gap-1.5" data-inline-editor={kind}>
      {!ed.editing ? (
        <>
          {children}
          <button
            type="button"
            onClick={ed.start}
            aria-label={`Edit ${label}`}
            title={`Edit ${label}`}
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border-subtle text-text-secondary hover:border-primary hover:text-primary"
          >
            <HiOutlinePencilSquare aria-hidden="true" className="h-4 w-4" />
          </button>
        </>
      ) : (
        <form
          className="flex flex-wrap items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            void ed.submit();
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              ed.cancel();
            }
          }}
        >
          <label htmlFor={id} className="sr-only">
            {label}
          </label>
          <input
            id={id}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            value={ed.draft}
            disabled={ed.saving}
            onChange={(e) => ed.change(e.target.value)}
            aria-invalid={ed.error ? true : undefined}
            aria-describedby={ed.error ? `${id}-err` : undefined}
            className="h-8 w-28 max-w-full rounded-md border border-border-subtle bg-white px-2 text-sm disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={ed.saving}
            aria-label={ed.saving ? `Saving ${label}` : `Save ${label}`}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md bg-primary text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {ed.saving ? <span data-testid="inline-spinner" className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden="true" /> : <HiCheck aria-hidden="true" className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={ed.cancel}
            disabled={ed.saving}
            aria-label={`Cancel editing ${label}`}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-border-subtle disabled:cursor-not-allowed disabled:opacity-60"
          >
            <HiXMark aria-hidden="true" className="h-4 w-4" />
          </button>
        </form>
      )}
      {ed.error && (
        <p id={`${id}-err`} role="alert" className="w-full text-xs text-badge-discount">
          {ed.error}
        </p>
      )}
      {ed.notice && (
        <p role="alert" className="w-full text-xs text-badge-discount">
          {ed.notice}{" "}
          <button type="button" onClick={ed.dismissNotice} className="underline">
            Dismiss
          </button>
        </p>
      )}
      <span role="status" aria-live="polite" className={flash ? "text-xs text-tertiary" : "sr-only"}>
        {flash ? "Saved" : ""}
      </span>
    </div>
  );
}
