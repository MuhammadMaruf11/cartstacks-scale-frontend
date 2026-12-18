"use client";
import { ConfigProvider } from "antd";

// Aligns antd controls used on storefront pages (Select, Input, Button, Radio,
// Steps…) with the homepage palette instead of antd's default blue. Wrapped
// around the PAGE CONTENT only — the shared header/footer and the admin panel
// keep their existing appearance.
export default function StorefrontTheme({ children }: { children: React.ReactNode }) {
  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: "#ec4f11",
          colorLink: "#3d265f",
          colorLinkHover: "#ff6600",
          colorBorder: "#e2e8f0",
          colorTextBase: "#171717",
          borderRadius: 8,
        },
      }}
    >
      {children}
    </ConfigProvider>
  );
}
