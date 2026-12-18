import { Language } from "@/constant/translations";
import { create } from "zustand";
import { persist } from "zustand/middleware";

// The public storefront is English-only. The store (and `useTranslation`) is
// kept only because a few shared labels still read their text through it; it is
// pinned to "en". `version` + `migrate` discard a previously persisted "bn"
// choice from visitors' browsers so nobody stays stuck on Bangla labels.
interface LanguageState {
  lang: Language;
  setLang: (lang: Language) => void;
}

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      lang: "en",
      setLang: (lang) => set({ lang }),
    }),
    {
      name: "lang-storage",
      version: 1,
      migrate: () => ({ lang: "en" }) as Partial<LanguageState>,
    },
  ),
);
