"use client";

import { useTranslation } from "@/hooks/useTranslation";

const ShopText = () => {
  const t = useTranslation();
  return <>{t("shopNow")}</>;
};

export default ShopText;
