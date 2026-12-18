"use client";

import { useTranslation } from "@/hooks/useTranslation";

const SeeAllText = () => {
  const t = useTranslation();
  return <>{t("seeAllProducts")}</>;
};

export default SeeAllText;
