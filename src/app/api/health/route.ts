import { CORS_PNA_HEADERS } from "@/lib/hls-proxy";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      mode: "server",
      version: "3.0.0",
      providers: ["moviebox"],
      streamingApi: "MovieBox",
    },
    { headers: CORS_PNA_HEADERS },
  );
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_PNA_HEADERS });
}
