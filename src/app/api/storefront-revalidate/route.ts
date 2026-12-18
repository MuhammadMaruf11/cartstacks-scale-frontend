import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { refuseIfNotAdmin } from "@/lib/adminRouteAuth";
import { PROMOTIONS_TAG } from "@/lib/cacheTags";

// Called by the admin panel after a Campaign / Flash Sale create, update, delete or
// publish toggle. Expires only the promotion-related fetch data (not the whole cache)
// and the homepage, so the storefront shows the change on the next request.
export async function POST(req: NextRequest) {
  const refused = await refuseIfNotAdmin(req);
  if (refused) return refused;

  revalidateTag(PROMOTIONS_TAG, { expire: 0 });
  revalidatePath("/");
  return NextResponse.json({ revalidated: true });
}
