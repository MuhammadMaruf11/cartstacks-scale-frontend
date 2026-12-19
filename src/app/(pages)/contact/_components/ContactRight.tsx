/* eslint-disable react-hooks/set-state-in-effect */
"use client";
import { useEffect, useState } from "react";
import {
  FaCircle,
  FaMailBulk,
  FaPhone,
  FaRegCircle,
  FaUser,
} from "react-icons/fa";
import { FaRegMessage } from "react-icons/fa6";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import toast from "react-hot-toast";
import { useContactFormFields } from "@/hooks/useContactAdmin";

const FIELD_ICON: Record<string, React.ElementType> = {
  name: FaUser,
  email: FaMailBulk,
  phone: FaPhone,
  message: FaRegMessage,
};

interface ContactFormField {
  id: string;
  label: string;
  fieldKey: string;
  type: string;
  required: boolean;
  sortOrder: number;
}

// "Subject" is a fixed set of contact reasons, not part of the admin's
// configurable Contact Form Fields — it's a separate, deliberate business
// choice, so it isn't sourced from the dynamic field list below.
const SUBJECTS = ["Order & Delivery", "Exchange", "Claim", "Other"];

export default function ContactRight() {
  const { data: fieldsData, isLoading: isLoadingFields } = useContactFormFields();
  const fields: ContactFormField[] = (fieldsData?.data?.data ?? fieldsData?.data ?? [])
    .slice()
    .sort((a: ContactFormField, b: ContactFormField) => a.sortOrder - b.sortOrder);

  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset the values map whenever the admin-configured field set changes,
  // so a removed field doesn't linger in the payload.
  useEffect(() => {
    setValues((prev) => {
      const next: Record<string, string> = {};
      fields.forEach((f) => {
        next[f.fieldKey] = prev[f.fieldKey] ?? "";
      });
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fields.map((f) => f.fieldKey).join(",")]);

  const handleChange = (fieldKey: string, value: string) => {
    setValues((prev) => ({ ...prev, [fieldKey]: value }));
  };

  const handleSubmit = async () => {
    const missing = fields.filter((f) => f.required && !values[f.fieldKey]?.trim());
    if (missing.length > 0) {
      toast.error(`Please fill in: ${missing.map((f) => f.label).join(", ")}`);
      return;
    }

    setIsSubmitting(true);
    try {
      const { data: res } = await clientApi.post(endpoints.contact.submit, {
        data: { ...values, subject },
      });
      const caseNumber = res?.data?.caseNumber ?? res?.caseNumber;
      toast.success(
        caseNumber
          ? `Your message has been sent! Your case number is ${caseNumber} — please save it for reference.`
          : "Your message has been sent! We'll get back to you soon.",
      );
      setValues((prev) => Object.fromEntries(Object.keys(prev).map((k) => [k, ""])));
    } catch {
      toast.error("Failed to send your message. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="storefront-content-card col-span-1 min-w-0 space-y-6 overflow-hidden rounded-xl border p-4 shadow-sm sm:p-6 md:col-span-7 lg:p-8">
      <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-4 sm:mb-6">
        Contact form
      </h2>

      {isLoadingFields ? (
        <p className="text-sm text-slate-400">Loading form...</p>
      ) : fields.length === 0 ? (
        <p className="text-sm text-red-500">
          The contact form hasn&apos;t been configured yet. Please contact support directly.
        </p>
      ) : (
        <div className="space-y-4">
          {fields.map((field) => {
            const Icon = FIELD_ICON[field.fieldKey] ?? FaUser;
            if (field.type === "textarea") {
              return (
                <div className="relative" key={field.id}>
                  <Icon className="absolute left-3 top-3 text-slate-400" size={18} />
                  <textarea
                    placeholder={field.label}
                    rows={5}
                    value={values[field.fieldKey] ?? ""}
                    onChange={(e) => handleChange(field.fieldKey, e.target.value)}
                    className="w-full pl-10 sm:pl-12 pr-3 sm:pr-4 py-2.5 sm:py-3 border border-border-subtle rounded-lg focus:outline-none focus:ring-2 focus:border-transparent resize-none text-sm sm:text-base"
                  />
                </div>
              );
            }
            return (
              <div className="relative" key={field.id}>
                <Icon className="absolute left-3 top-3 text-slate-400" size={18} />
                <input
                  type={field.type === "email" ? "email" : field.type === "phone" || field.fieldKey === "phone" ? "tel" : "text"}
                  placeholder={`${field.label}${field.required ? "" : " (Optional)"}`}
                  value={values[field.fieldKey] ?? ""}
                  onChange={(e) => handleChange(field.fieldKey, e.target.value)}
                  className="w-full pl-10 sm:pl-12 pr-3 sm:pr-4 py-2.5 sm:py-3 border border-border-subtle rounded-lg focus:outline-none focus:ring-2 focus:border-transparent text-sm sm:text-base"
                />
              </div>
            );
          })}
        </div>
      )}

      <div>
        <p className="text-sm font-medium mb-2">Select subject</p>
        <div className="flex flex-wrap gap-2 sm:gap-3" role="group" aria-label="Contact subject">
          {SUBJECTS.map((sub) => (
            <button
              key={sub}
              type="button"
              aria-pressed={subject === sub}
              onClick={() => setSubject(sub)}
              className={`flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition sm:gap-2 sm:px-6 sm:py-2.5 sm:text-base bg-surface-bg text-slate-900 border-border-subtle ${subject === sub ? "border-primary" : ""}`}
            >
              <span className="whitespace-nowrap">{sub}</span>
              <span
                className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full border border-gray-500 flex items-center justify-center shrink-0 ${subject === sub ? "border-primary text-primary" : ""}`}
              >
                {subject === sub ? <FaCircle size={14} /> : <FaRegCircle size={14} />}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-between items-center pt-2">
        <p className="text-xs text-slate-500">
          By sending, you agree to our terms & privacy.
        </p>
        <button
          onClick={handleSubmit}
          disabled={isSubmitting || fields.length === 0}
          className="rounded-lg bg-primary px-8 py-3 font-medium text-white transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
        >
          {isSubmitting ? "Sending..." : "Send Message"}
        </button>
      </div>
    </div>
  );
}
