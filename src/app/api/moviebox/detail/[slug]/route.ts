import { NextRequest, NextResponse } from "next/server";
import { movieboxGet } from "@/lib/moviebox";
import { isAnimeContent } from "@/lib/anime-only";

export const revalidate = 300;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    if (!slug) return NextResponse.json({ error: "Missing MovieBox detail slug" }, { status: 400 });
    const data = await movieboxGet<any>(`/detail/${encodeURIComponent(slug)}`, 15000);
    const payload = data?.data ?? data;
    const subject = payload?.subject ?? payload;
    if (!isAnimeContent(subject)) {
      return NextResponse.json({ error: "Only anime series and anime movies are available on Kitsune." }, { status: 404 });
    }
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
