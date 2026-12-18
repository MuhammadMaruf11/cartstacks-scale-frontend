export type Language = "en" | "bn";

type TranslationEntry = {
  en: string;
  bn: string;
};

// ১. ট্রান্সলেশন ডিকশনারি
export const translationDictionary = {
  "0": { en: "0", bn: "০" },
  "1": { en: "1", bn: "১" },
  "2": { en: "2", bn: "২" },
  "3": { en: "3", bn: "৩" },
  "4": { en: "4", bn: "৪" },
  "5": { en: "5", bn: "৫" },
  "6": { en: "6", bn: "৬" },
  "7": { en: "7", bn: "৭" },
  "8": { en: "8", bn: "৮" },
  "9": { en: "9", bn: "৯" },

  callUs: { en: "Call Us Now", bn: "কল করুন" },
  shopNow: { en: "Shop Now", bn: "এখনই কিনুন" },
  buyNow: { en: "Buy Now", bn: "এখনই কিনুন" },
  seeAllProducts: { en: "See All Products", bn: "সব পণ্য দেখুন" },
  seeProducts: { en: "See Products", bn: "পণ্য দেখুন" },
  search: { en: "Search", bn: "খুঁজুন" },
} as const satisfies Record<string, TranslationEntry>;

export type TranslationKeys = keyof typeof translationDictionary;

export const translations: Record<Language, Record<string, string>> = {
  en: Object.fromEntries(
    Object.entries(translationDictionary).map(([key, value]) => [
      key,
      value.en,
    ]),
  ),
  bn: Object.fromEntries(
    Object.entries(translationDictionary).map(([key, value]) => [
      key,
      value.bn,
    ]),
  ),
};

export const hasTranslation = (key: string): key is TranslationKeys =>
  Object.prototype.hasOwnProperty.call(translationDictionary, key);

const BN_DIGIT_MAP: Record<string, string> = {
  "0": "\u09E6",
  "1": "\u09E7",
  "2": "\u09E8",
  "3": "\u09E9",
  "4": "\u09EA",
  "5": "\u09EB",
  "6": "\u09EC",
  "7": "\u09ED",
  "8": "\u09EE",
  "9": "\u09EF",
};

export const translateDigits = (value: string | number, lang: Language) => {
  const text = String(value);

  if (lang !== "bn") {
    return text;
  }

  return text.replace(/\d/g, (digit) => BN_DIGIT_MAP[digit] ?? digit);
};

export const translateText = (
  key: string,
  lang: Language,
  params?: Record<string, string | number>,
) => {
  let text = hasTranslation(key) ? translationDictionary[key][lang] : key;

  if (params) {
    Object.entries(params).forEach(([paramKey, value]) => {
      text = text.replaceAll(`{${paramKey}}`, String(value));
    });
  }

  return translateDigits(text, lang);
};
