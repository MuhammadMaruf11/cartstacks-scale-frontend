import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { refuseIfNotAdmin } from "@/lib/adminRouteAuth";

// Called by the Homepage Builder right after a publish so the public "/" shows
// the new layout immediately instead of waiting for its fetch cache to expire.
// Only an authenticated admin may trigger it (see refuseIfNotAdmin).
export async function POST(req: NextRequest) {
  const refused = await refuseIfNotAdmin(req);
  if (refused) return refused;

  revalidatePath("/");
  return NextResponse.json({ revalidated: true });
}
