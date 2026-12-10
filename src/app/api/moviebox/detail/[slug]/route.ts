import { NextRequest, NextResponse } from "next/server";
import { movieboxGet } from "@/lib/moviebox";

export const revalidate = 300;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    if (!slug) return NextResponse.json({ error: "Missing MovieBox detail slug" }, { status: 400 });
    const data = await movieboxGet<any>(`/detail/${encodeURIComponent(slug)}`, 15000);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "MovieBox detail lookup failed" },
      { status: 502 },
    );
  }
}
