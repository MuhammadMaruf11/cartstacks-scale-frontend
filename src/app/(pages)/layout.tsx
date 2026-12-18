import StorefrontShell from "@/components/common/StorefrontShell";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <StorefrontShell>{children}</StorefrontShell>;
}
