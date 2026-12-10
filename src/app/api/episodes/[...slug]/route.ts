import { NextRequest, NextResponse } from "next/server";
import { resolveMovieBoxEpisodes } from "@/lib/moviebox";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string[] }> },
) {
  try {
    const { slug } = await context.params;
    const animeId = Number(slug[0]);
    if (!Number.isInteger(animeId) || animeId <= 0) {
      return NextResponse.json({ error: "Invalid AniList anime ID" }, { status: 400 });
    }
    const result = await resolveMovieBoxEpisodes(animeId);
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
