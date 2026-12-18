"use client";

import type { ReactNode } from "react";
import { Alert, Button, Card, Skeleton } from "antd";
import { apiErrorMessage } from "@/lib/apiError";
import type { SectionMessage } from "@/lib/visitorTraffic";

interface Props {
  id: string;
  title: string;
  description: string;
  /** false while the date range is invalid / incomplete: the section stays idle and shows nothing */
  active: boolean;
  isLoading: boolean; // no data yet (first load)
  isError: boolean;
  error: unknown;
  /** the previous range stays visible (dimmed) while a new one loads: never mistaken for the new range */
  refreshing: boolean;
  onRetry: () => void;
  hasData: boolean;
  /** the date range these numbers cover (from the API response), e.g. "4 Mar – 10 Mar 2027"; hidden while the previous range is still shown during a refresh */
  period?: string | null;
  children: ReactNode;
}

// Shared loading / error (+Retry) / refreshing shell of the 05C sections. Each section loads and fails on its own.
export default function SectionFrame({ id, title, description, active, isLoading, isError, error, refreshing, onRetry, hasData, period, children }: Props) {
  const status = (error as any)?.response?.status as number | undefined;
  const denied = status === 403 || status === 401;
  return (
    <section aria-labelledby={`${id}-title`} data-testid={`section-${id}`} className="space-y-3">
      <div>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h2 id={`${id}-title`} className="text-lg font-semibold text-gray-900">{title}</h2>
          {period && !refreshing && <span className="text-xs text-gray-500" data-testid={`${id}-period`}>{period}</span>}
        </div>
        <p className="text-sm text-gray-600">{description}</p>
      </div>
      {active && isError && (
        <Alert
          type={denied ? "warning" : "error"}
          showIcon
          title={status === 403 ? "You don't have permission to view this report." : status === 401 ? "Your session has expired. Sign in again." : `${title} could not be loaded.`}
          description={denied ? undefined : apiErrorMessage(error, "Something went wrong while loading this report.")}
          action={denied ? undefined : <Button size="small" onClick={onRetry}>Retry</Button>}
        />
      )}
      {active && isLoading && !hasData && !isError && (
        <div data-testid={`${id}-loading`} aria-busy="true" className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Card size="small"><Skeleton active paragraph={{ rows: 5 }} /></Card>
          <Card size="small"><Skeleton active paragraph={{ rows: 5 }} /></Card>
        </div>
      )}
      {active && hasData && (
        <div className={refreshing ? "space-y-3 opacity-60 transition-opacity" : "space-y-3"} aria-busy={refreshing}>{children}</div>
      )}
    </section>
  );
}

export function MessageAlert({ message }: { message: SectionMessage }) {
  return <Alert type={message.kind} showIcon title={message.title} description={message.description} data-testid="section-message" />;
}
