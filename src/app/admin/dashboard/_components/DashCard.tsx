"use client";

import type { ReactNode } from "react";
import { Skeleton } from "antd";

interface Props {
  title: string;
  hint?: string;
  action?: ReactNode;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  empty?: boolean;
  emptyText?: string;
  rows?: number;
  children: ReactNode;
}

/** One card frame for every dashboard section: title, loading, error+retry, empty. */
export default function DashCard({
  title,
  hint,
  action,
  loading,
  error,
  onRetry,
  empty,
  emptyText = "Nothing to show yet.",
  rows = 3,
  children,
}: Props) {
  return (
    <section className="min-w-0 rounded-xl border border-border-subtle bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-text-secondary">{title}</h3>
          {hint && <p className="mt-0.5 text-xs text-text-muted">{hint}</p>}
        </div>
        {action}
      </div>
      {loading ? (
        <Skeleton active paragraph={{ rows }} title={false} />
      ) : error ? (
        <div role="alert" className="rounded-lg bg-surface-muted p-4 text-sm text-text-secondary">
          <p>This section could not be loaded.</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 font-medium text-primary hover:underline"
            >
              Try again
            </button>
          )}
        </div>
      ) : empty ? (
        <p className="rounded-lg bg-surface-muted p-4 text-sm text-text-muted">{emptyText}</p>
      ) : (
        children
      )}
    </section>
  );
}
