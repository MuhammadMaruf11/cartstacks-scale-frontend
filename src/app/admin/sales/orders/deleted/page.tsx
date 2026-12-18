import { redirect } from "next/navigation";

// PHASE 11EK: this screen was merged into the unified order screens. The address is kept so old bookmarks and links still work.
export default function Page() { redirect("/admin/sales/orders?view=deleted"); }
