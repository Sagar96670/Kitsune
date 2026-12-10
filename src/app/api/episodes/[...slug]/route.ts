import { NextRequest, NextResponse } from "next/server";
import { resolveMovieBoxEpisodes, resolveMovieBoxEpisodesBySlug } from "@/lib/moviebox";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string[] }> },
) {
  try {
    const { slug } = await context.params;
    const rawId = String(slug[0] || "");
    const animeId = Number(rawId);
    const result = /^\\d+$/.test(rawId) && Number.isInteger(animeId) && animeId > 0
      ? await resolveMovieBoxEpisodes(animeId)
      : await resolveMovieBoxEpisodesBySlug(rawId);
    return NextResponse.json({
      mappings: result.rawResponse.mappings,
      providers: result.rawResponse.providers,
      totalEpisodes: result.totalEpisodes,
      episodes: result.episodes,
      availableProviders: result.availableProviders,
    }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
  } catch (error: any) {
    return NextResponse.json({
      error: error?.message || "MovieBox episode lookup failed",
      mappings: {},
      providers: {},
      totalEpisodes: 0,
      episodes: [],
      availableProviders: [],
    }, { status: 502 });
  }
}
