/* eslint-disable @typescript-eslint/no-explicit-any */
import { UseFormWatch, UseFormSetValue } from "react-hook-form";

interface UseAutoSlugProps {
  watch: UseFormWatch<any>;
  setValue: UseFormSetValue<any>;
  nameField?: string;
  slugField?: string;
}

export const useAutoSlug = ({
  watch,
  setValue,
  nameField = "name",
  slugField = "slug",
}: UseAutoSlugProps) => {
  watch(nameField);

  // ইনপুট চেঞ্জ হ্যান্ডলার যা সরাসরি নেম ফিল্ডে ব্যবহার করা যাবে
  const handleNameChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    fieldChange: (val: string) => void,
  ) => {
    const value = e.target.value;
    fieldChange(value);

    // অটো স্ল্যাগ জেনারেট
    const generatedSlug = value
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "");

    setValue(slugField, generatedSlug, { shouldValidate: true });
  };

  return { handleNameChange };
};
