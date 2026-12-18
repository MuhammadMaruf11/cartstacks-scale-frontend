"use client";

import { CgCloseO } from "react-icons/cg";

interface FormErrorProps {
  message?: string;
}

export default function FormError({
  message = "An error occurred while processing the form. Please check your inputs.",
}: FormErrorProps) {
  return (
    <div className="rounded-xl bg-badge-discount/10 p-4 border border-badge-discount/30 flex items-start space-x-3 mb-6">
      <CgCloseO className="w-5 h-5 text-badge-discount shrink-0 mt-0.5" />
      <div className="space-y-0.5">
        <h4 className="text-sm font-semibold text-badge-discount">Submission Error</h4>
        <p className="text-xs text-badge-discount leading-relaxed">{message}</p>
      </div>
    </div>
  );
}
