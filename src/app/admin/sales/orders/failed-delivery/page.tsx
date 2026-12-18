import { redirect } from "next/navigation";
import { legacyStatusRedirect } from "@/lib/orderStatusRoutes";

// 11EK: this status is now a filter of All Orders. The old URL still works (bookmarks, links) and lands on the filtered list.
export default function LegacyStatusOrdersPage() {
  redirect(legacyStatusRedirect("failed-delivery"));
}
