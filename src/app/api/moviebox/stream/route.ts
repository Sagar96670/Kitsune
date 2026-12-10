import { NextRequest, NextResponse } from "next/server";
import { movieboxGet } from "@/lib/moviebox";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const subjectId = params.get("subject_id") || "";
    const detailPath = params.get("detail_path") || "";
    const se = Number(params.get("se") ?? 1);
    const ep = Number(params.get("ep") ?? 1);
    if (!subjectId || !detailPath || !Number.isFinite(se) || !Number.isFinite(ep)) {
      return NextResponse.json({ error: "subject_id, detail_path, se and ep are required" }, { status: 400 });
    }

    const query = new URLSearchParams({
      detail_path: detailPath,
      se: String(se),
      ep: String(ep),
    });
    const [stream, captionData] = await Promise.all([
      movieboxGet<any>(`/api/stream/${encodeURIComponent(subjectId)}?${query.toString()}`),
      movieboxGet<any>(`/api/stream/${encodeURIComponent(subjectId)}/captions?${query.toString()}`).catch(() => ({ captions: [] })),
    ]);

    if (!stream?.has_resource) {
      return NextResponse.json({
        streams: [],
        subtitles: [],
        error: stream?.note || "MovieBox has no playable resource for this episode",
      }, { status: 404 });
    }

    const sources = (Array.isArray(stream.sources) ? stream.sources : [])
      .filter((source: any) => source?.resolution && source?.format && source?.url)
      .map((source: any, index: number) => {
        const proxyParams = new URLSearchParams({
          subject_id: subjectId,
          detail_path: detailPath,
          se: String(stream.se ?? se),
          ep: String(stream.ep ?? ep),
          res: String(source.resolution),
        });
        return {
          url: `/api/moviebox/proxy?${proxyParams.toString()}`,
          type: "mp4",
          quality: String(source.resolution),
          server: `MovieBox ${source.resolution}`,
          priority: index,
          isActive: true,
        };
      });

    const subtitles = (Array.isArray(captionData?.captions) ? captionData.captions : [])
      .filter((caption: any) => caption?.lan && caption?.url)
      .map((caption: any) => {
        const captionParams = new URLSearchParams({
          subject_id: subjectId,
          detail_path: detailPath,
          se: String(stream.se ?? se),
          ep: String(stream.ep ?? ep),
          lang: String(caption.lan),
        });
        return {
          lang: String(caption.lan),
          label: String(caption.lan),
          url: `/api/moviebox/caption?${captionParams.toString()}`,
          default: false,
        };
      });

    return NextResponse.json({
      anilistId: 0,
      episode: ep,
      audio: "sub",
      streams: sources,
      subtitles,
      intro: { start: 0, end: 0 },
      outro: { start: 0, end: 0 },
      headers: {},
      resolvedSeason: stream.se ?? se,
      resolvedEpisode: stream.ep ?? ep,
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
