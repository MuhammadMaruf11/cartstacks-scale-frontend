"use client";

import { Button } from "antd";
import { CgDanger } from "react-icons/cg";

interface TableErrorProps {
  message?: string;
  onRetry?: () => void;
}

export default function TableError({
  message = "Failed to load table data. Please try again.",
  onRetry,
}: TableErrorProps) {
  return (
    <div className="admin-card p-12 text-center flex flex-col items-center justify-center space-y-4">
      <div className="w-12 h-12 rounded-full bg-badge-discount/10 flex items-center justify-center text-badge-discount">
        <CgDanger className="w-6 h-6" />
      </div>
      <div className="space-y-1">
        <h3 className="admin-section-title">
          Something went wrong
        </h3>
        <p className="text-sm text-text-muted max-w-sm">{message}</p>
      </div>
      {onRetry && (
        <Button
          onClick={onRetry}
          type="primary"
          className="bg-primary hover:bg-primary/90 text-white rounded-xl h-10 px-6 border-none font-medium shadow-sm"
        >
          Try Again
        </Button>
      )}
    </div>
  );
}
