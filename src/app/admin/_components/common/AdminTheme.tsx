"use client";
import { ConfigProvider } from "antd";

// One antd theme for the whole admin panel, built from the Bikubuy tokens in
// globals.css. Modals, drawers, dropdowns and popovers render in portals but
// still read this context, so they match the pages they open from.
export default function AdminTheme({ children }: { children: React.ReactNode }) {
  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: "#ec4f11",
          colorLink: "#ec4f11",
          colorLinkHover: "#ff6600",
          colorSuccess: "#006c49",
          colorError: "#ef4444",
          colorTextBase: "#3d265f",
          colorTextPlaceholder: "#94a3b8",
          colorBorder: "#e2e8f0",
          colorBgLayout: "#f8fafc",
          borderRadius: 10,
          controlHeight: 38,
          fontSize: 14,
        },
        components: {
          Table: {
            headerBg: "#f8fafc",
            headerColor: "#64748b",
            headerSplitColor: "transparent",
            rowHoverBg: "#f8fafc",
            borderColor: "#e2e8f0",
          },
          Modal: { borderRadiusLG: 14 },
          Drawer: {},
          Card: { borderRadiusLG: 12 },
          Tabs: { itemSelectedColor: "#ec4f11", inkBarColor: "#ec4f11" },
        },
      }}
    >
      {children}
    </ConfigProvider>
  );
}
