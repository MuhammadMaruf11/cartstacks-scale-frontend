import Link from "next/link";
import type { ReactNode } from "react";
import { IoArrowBack } from "react-icons/io5";

interface Props {
  title: string;
  description?: string;
  backHref?: string;
  backLabel?: string;
  actions?: ReactNode;
}

/** Standard admin page header: title, optional description, back link, actions. */
export default function AdminPageHeader({
  title,
  description,
  backHref,
  backLabel = "Back",
  actions,
}: Props) {
  return (
    <div className="admin-page-header">
      <div className="min-w-0 flex-1">
        {backHref && (
          <Link
            href={backHref}
            className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-text-secondary/70 hover:text-primary"
          >
            <IoArrowBack className="h-3.5 w-3.5" />
            {backLabel}
          </Link>
        )}
        <h1 className="admin-page-title">{title}</h1>
        {description && <p className="admin-page-desc">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
