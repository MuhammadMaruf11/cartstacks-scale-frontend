"use client";

import { Form } from "antd";
import { useState } from "react";

interface ScriptEditorFieldProps {
  name: string;
  label: string;
  description: string;
  locationBadge: string;
  placeholder?: string;
}

export const ScriptEditorField = ({
  name,
  label,
  description,
  locationBadge,
  placeholder = "// Paste your JavaScript logic here (without <script> tags)...",
}: ScriptEditorFieldProps) => {
  const [lineCount, setLineCount] = useState(1);

  return (
    <div className="space-y-2.5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <label className="block font-semibold text-text-secondary text-sm">
            {label}
          </label>
          <p className="text-text-muted text-xs mt-0.5">{description}</p>
        </div>

        <span className="inline-flex items-center self-start sm:self-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-border-subtle">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          {locationBadge}
        </span>
      </div>

      {/* IDE-Style Editor Container */}
      <div className="group rounded-xl overflow-hidden border border-slate-700/80 bg-[#0d1117] shadow-sm transition-all focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
        {/* Top Bar with Opening Tag */}
        <div className="flex items-center justify-between px-4 py-2 bg-[#161b22] border-b border-slate-800 select-none">
          <div className="flex items-center gap-3">
            {/* Subtle Mac-style dots */}
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
            </div>
            <span className="text-xs font-mono text-sky-400">
              &lt;script&gt;
            </span>
          </div>

          <span className="text-[11px] font-mono text-slate-500">
            JS &middot; {lineCount} {lineCount === 1 ? "line" : "lines"}
          </span>
        </div>

        {/* Code Textarea */}
        <Form.Item name={name} noStyle>
          <textarea
            rows={6}
            spellCheck={false}
            onChange={(e) => {
              const lines = e.target.value.split("\n").length;
              setLineCount(lines || 1);
            }}
            className="w-full block bg-[#0d1117] text-slate-100 font-mono text-[13px] leading-relaxed p-4 focus:outline-none resize-y placeholder:text-slate-600"
            placeholder={placeholder}
          />
        </Form.Item>

        {/* Bottom Bar with Closing Tag */}
        <div className="flex items-center justify-between px-4 py-2 bg-[#161b22] border-t border-slate-800 select-none">
          <span className="text-xs font-mono text-sky-400">
            &lt;/script&gt;
          </span>
          <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">
            Auto-wrapped on storefront
          </span>
        </div>
      </div>
    </div>
  );
};
