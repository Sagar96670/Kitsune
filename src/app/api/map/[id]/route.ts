import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Legacy third-party provider ID mapping is no longer used by Kitsune.
export async function GET() {
  return NextResponse.json(
    { error: "Legacy provider mapping is disabled. Episode lookup is handled by MovieBox." },
    { status: 410 },
  );
}
