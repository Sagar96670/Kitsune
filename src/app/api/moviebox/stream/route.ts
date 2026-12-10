import { NextRequest, NextResponse } from "next/server";
import { movieboxGet } from "@/lib/moviebox";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const subjectId = params.get("subject_id") || "";
    const detailPath = params.get("detail_path") || "";
    const se = Number(params.get("se") ?? 0);
    const ep = Number(params.get("ep") ?? 0);

    if (!subjectId || !detailPath || !Number.isInteger(se) || !Number.isInteger(ep)) {
      return NextResponse.json(
        { error: "subject_id, detail_path, se and ep are required", streams: [], subtitles: [] },
        { status: 400 },
      );
    }

    const query = new URLSearchParams({
      detail_path: detailPath,
      se: String(se),
      ep: String(ep),
    });

    const [streamResponse, captionResponse, detailResponse] = await Promise.all([
      movieboxGet<any>(`/api/stream/${encodeURIComponent(subjectId)}?${query.toString()}`),
      movieboxGet<any>(`/api/stream/${encodeURIComponent(subjectId)}/captions?${query.toString()}`, 2500)
        .catch(() => ({ captions: [] })),
      movieboxGet<any>(`/detail/${encodeURIComponent(detailPath)}`, 2500).catch(() => null),
    ]);

    const detailData = detailResponse?.data ?? detailResponse;
    const detailSubject = detailData?.subject ?? {};
    const languageTracks = (Array.isArray(detailSubject?.dubs) ? detailSubject.dubs : [])
      .filter((dub: any) => dub?.subjectId && dub?.detailPath && dub?.lanName)
      .map((dub: any) => ({
        name: String(dub.lanName),
        subjectId: String(dub.subjectId),
        detailPath: String(dub.detailPath),
        isCurrent: String(dub.subjectId) === subjectId,
      }));
    // MovieBox API returns sources[] plus se/ep/has_resource at the root.
    const streamData = streamResponse?.data ?? streamResponse;
    const captionData = captionResponse?.data ?? captionResponse;
    const rawStreams = Array.isArray(streamData?.sources)
      ? streamData.sources
      : Array.isArray(streamData?.streams) ? streamData.streams : [];

    if (streamData?.has_resource === false || !rawStreams.some((source: any) => source?.url)) {
      return NextResponse.json({
        streams: [],
        subtitles: [],
        error: streamData?.note || "MovieBox has no playable resource for this episode",
      }, { status: 404 });
    }

    const resolvedSeason = Number(streamData?.se ?? streamData?.season ?? se);
    const resolvedEpisode = Number(streamData?.ep ?? streamData?.episode ?? ep);

    const orderedSources = rawStreams
      .filter((source: any) => source?.url)
      .sort((a: any, b: any) =>
        (Number.parseInt(String(b?.resolution || b?.quality || "0"), 10) || 0) -
        (Number.parseInt(String(a?.resolution || a?.quality || "0"), 10) || 0),
      );
    const seenQualities = new Set<string>();
    const streams = orderedSources
      .filter((source: any) => {
        const quality = String(source?.resolution || source?.quality || "best");
        if (seenQualities.has(quality)) return false;
        seenQualities.add(quality);
        return true;
      })
      .map((source: any, index: number) => {
        // Preserve MovieBox's exact resolution token for its proxy endpoint.
        const quality = String(source?.resolution || source?.quality || "best");
        const proxyParams = new URLSearchParams({
          subject_id: subjectId,
          detail_path: detailPath,
          se: String(resolvedSeason),
          ep: String(resolvedEpisode),
          res: quality,
        });
        return {
          url: `/api/moviebox/proxy?${proxyParams.toString()}`,
          type: String(source?.format || "mp4").toLowerCase().includes("dash") ? "mpd" : "mp4",
          quality,
          server: source?.source || `MovieBox ${quality}`,
          priority: index,
          isActive: true,
        };
      });

    const rawCaptions = Array.isArray(captionData?.captions)
      ? captionData.captions
      : Array.isArray(captionData) ? captionData : [];
    const subtitles = rawCaptions
      .filter((caption: any) => caption?.url)
      .map((caption: any) => {
        const lang = String(caption?.lan || caption?.language || caption?.lanName || "Subtitle");
        const captionParams = new URLSearchParams({
          subject_id: subjectId,
          detail_path: detailPath,
          se: String(resolvedSeason),
          ep: String(resolvedEpisode),
          lang,
        });
        return {
          lang,
          label: caption?.lanName || caption?.language || lang,
          url: `/api/moviebox/caption?${captionParams.toString()}`,
          default: false,
        };
      });

    return NextResponse.json({
      anilistId: 0,
      episode: resolvedEpisode,
      audio: params.get("audio") === "dub" ? "dub" : "sub",
      streams,
      subtitles,
      intro: { start: 0, end: 0 },
      outro: { start: 0, end: 0 },
      headers: {},
      resolvedSeason,
      resolvedEpisode,
      moviebox: { subjectId, detailPath, season: resolvedSeason, episode: resolvedEpisode, languages: languageTracks },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    return NextResponse.json({
      streams: [],
      subtitles: [],
      error: error?.message || "MovieBox stream lookup failed",
      intro: { start: 0, end: 0 },
      outro: { start: 0, end: 0 },
    }, { status: 502 });
  }
}