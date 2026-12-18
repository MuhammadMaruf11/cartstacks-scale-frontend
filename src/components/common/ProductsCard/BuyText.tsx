"use client";

import { useTranslation } from "@/hooks/useTranslation";

const BuyText = () => {
  const t = useTranslation();
  return <>{t("buyNow")}</>;
};

export default BuyText;
