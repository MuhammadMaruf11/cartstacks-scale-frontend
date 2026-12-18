import { NextResponse } from "next/server";

// Liveness probe for Docker. Deliberately has NO backend/DB dependency and no
// auth, so a backend outage never marks the web container unhealthy (and
// restarts it for nothing). Exposes nothing but a static status.
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ status: "ok" });
}
