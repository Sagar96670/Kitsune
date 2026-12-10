import { NextRequest } from "next/server";
import { MOVIEBOX_API_BASE_URL } from "@/lib/moviebox";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const subjectId = params.get("subject_id") || "";
  const detailPath = params.get("detail_path") || "";
  const se = params.get("se") || "1";
  const ep = params.get("ep") || "1";
  const lang = params.get("lang") || "";
  if (!subjectId || !detailPath || !lang) {
    return new Response("subject_id, detail_path and lang are required", { status: 400 });
  }
  const query = new URLSearchParams({ detail_path: detailPath, se, ep });
  const target = `${MOVIEBOX_API_BASE_URL}/api/stream/${encodeURIComponent(subjectId)}/subtitles/${encodeURIComponent(lang)}?${query.toString()}`;
  try {
    const upstream = await fetch(target, { cache: "no-store", redirect: "follow" });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "text/vtt; charset=utf-8",
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (error: any) {
    return new Response(error?.message || "MovieBox caption proxy failed", { status: 502 });
  }
}
