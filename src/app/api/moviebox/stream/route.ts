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
    const [streamResponse, captionResponse] = await Promise.all([
      movieboxGet<any>(`/api/stream/${encodeURIComponent(subjectId)}?${query.toString()}`),
      movieboxGet<any>(`/api/stream/${encodeURIComponent(subjectId)}/captions?${query.toString()}`)
        .catch(() => ({ captions: [] })),
    ]);

    const streamData = streamResponse?.data ?? streamResponse;
    const captionData = captionResponse?.data ?? captionResponse;
    const rawStreams = Array.isArray(streamData?.streams)
      ? streamData.streams
      : Array.isArray(streamData?.sources) ? streamData.sources : [];

    if (!rawStreams.length) {
      return NextResponse.json({
        streams: [],
        subtitles: [],
        error: streamData?.note || "MovieBox has no playable resource for this episode",
      }, { status: 404 });
    }

    const streams = rawStreams
      .filter((source: any) => source?.url)
      .map((source: any, index: number) => {
        const quality = String(
          source?.quality || source?.resolutions || source?.resolution || "Auto",
        );
        const proxyParams = new URLSearchParams({
          subject_id: subjectId,
          detail_path: detailPath,
          se: String(streamData?.season ?? se),
          ep: String(streamData?.episode ?? ep),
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
        const lang = String(caption?.language || caption?.lanName || caption?.lan || "Subtitle");
        const captionParams = new URLSearchParams({
          subject_id: subjectId,
          detail_path: detailPath,
          se: String(streamData?.season ?? se),
          ep: String(streamData?.episode ?? ep),
          lang,
        });
        return {
          lang,
          label: lang,
          url: `/api/moviebox/caption?${captionParams.toString()}`,
          default: false,
        };
      });

    return NextResponse.json({
      anilistId: 0,
      episode: ep,
      audio: "sub",
      streams,
      subtitles,
      intro: { start: 0, end: 0 },
      outro: { start: 0, end: 0 },
      headers: {},
      resolvedSeason: streamData?.season ?? se,
      resolvedEpisode: streamData?.episode ?? ep,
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
