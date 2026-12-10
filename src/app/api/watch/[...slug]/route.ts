import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Legacy provider-based watch URLs are intentionally disabled.
// Kitsune now resolves playback through /api/moviebox/stream.
export async function GET() {
  return NextResponse.json(
    { error: "Legacy watch provider route is disabled. Use the MovieBox episode integration." },
    { status: 410 },
  );
}
