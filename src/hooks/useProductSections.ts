/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useSiteSetting, useSaveSiteSetting } from "@/hooks/useSettings";

const SETTING_KEY = "product_sections";

export interface ProductSectionItem {
  id: string;
  title: string;
  filterType:
    | "best-selling"
    | "featured"
    | "new-collection"
    | "accessories"
    | "category"
    // legacy values from before the unlimited category tree — read as "category"
    | "subcategory"
    | "childCategory";
  // Only meaningful for the category source — the id of the selected category
  // (ANY depth; the section also lists everything below it).
  categoryId?: string;
  sortIndex: number;
  status: "active" | "inactive";
}

// The homepage's list of dynamic sections is small, ordered, admin-managed
// data — stored as one JSON array under a single settings key, same pattern
// as Header/Footer Setup.
export function useProductSections() {
  const { data, isLoading } = useSiteSetting(SETTING_KEY);
  const { mutate: persist } = useSaveSiteSetting(SETTING_KEY);
  const queryClient = useQueryClient();

  const sections: ProductSectionItem[] = data?.data?.value?.sections ?? data?.value?.sections ?? [];

  const saveSections = (next: ProductSectionItem[], successMessage?: string) => {
    persist(
      { sections: next },
      {
        onSuccess: () => {
          if (successMessage) toast.success(successMessage);
          queryClient.invalidateQueries({ queryKey: ["settings", SETTING_KEY] });
        },
      },
    );
  };

  const createSection = (section: Omit<ProductSectionItem, "id">) => {
    const newSection: ProductSectionItem = { ...section, id: crypto.randomUUID() };
    saveSections([...sections, newSection], "Product section created successfully!");
  };

  const updateSection = (id: string, updates: Partial<ProductSectionItem>) => {
    saveSections(
      sections.map((s) => (s.id === id ? { ...s, ...updates } : s)),
      "Product section updated successfully!",
    );
  };

  const deleteSection = (id: string) => {
    saveSections(
      sections.filter((s) => s.id !== id),
      "Product section deleted successfully!",
    );
  };

  return { sections, isLoading, createSection, updateSection, deleteSection };
}
