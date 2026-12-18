"use client";
import { translateText } from "@/constant/translations";

// English-only storefront: labels always resolve to English, regardless of any
// value a visitor's browser may have stored by an older version of the site.
export const useTranslation = () => {
  return (key: string, params?: Record<string, string | number>) =>
    translateText(key, "en", params);
};
