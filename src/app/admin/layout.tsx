import type { Metadata } from "next";
import AdminShell from "./AdminShell";

// The admin panel is a private, authenticated tool. This (server) layout exists so
// the segment can carry metadata — the interactive shell itself is a client
// component (./AdminShell) and cannot export it. Without this, admin HTML inherited
// the STOREFRONT's title, description and Open Graph tags.
// `noindex` is a hint to search engines, NOT access control: every admin page and
// API call stays protected by authentication/authorization.
export const metadata: Metadata = {
  title: { absolute: "Admin Panel" },
  description: null,
  keywords: null,
  openGraph: null,
  twitter: null,
  alternates: null,
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
