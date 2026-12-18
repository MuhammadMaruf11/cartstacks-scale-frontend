import { redirect } from "next/navigation";

// PHASE 11EK: this screen was merged into the unified order screens. The address is kept so old bookmarks and links still work.
export default async function Page({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; redirect(`/admin/sales/orders/${encodeURIComponent(id)}/edit`); }
