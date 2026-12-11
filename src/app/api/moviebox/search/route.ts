import { NextRequest, NextResponse } from "next/server";
import { movieboxGet } from "@/lib/moviebox";
import { isAnimeContent } from "@/lib/anime-only";

export const revalidate = 180;

export async function GET(request: NextRequest) {
  try {
    const q = (request.nextUrl.searchParams.get("q") || "").trim();
    const page = Math.max(1, Number(request.nextUrl.searchParams.get("page")) || 1);
    if (!q) return NextResponse.json({ query: q, page, total: 0, items: [] });
    const response = await movieboxGet<any>(`/search?q=${encodeURIComponent(q)}&page=${page}`);
    const payload = response?.data ?? response;
    const items = (Array.isArray(payload?.items)
      ? payload.items
      : Array.isArray(payload?.results) ? payload.results : [])
      .filter((raw: any) => isAnimeContent(raw?.subject || raw));
    return NextResponse.json(
      { query: q, page, total: Number(payload?.total || payload?.totalCount || items.length), items },
      { headers: { "Cache-Control": "public, s-maxage=180, stale-while-revalidate=300" } },
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "MovieBox search failed", items: [] },
      { status: 502 },
    );
  }
}
