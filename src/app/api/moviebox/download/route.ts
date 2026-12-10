import { NextRequest } from "next/server";
import { MOVIEBOX_API_BASE_URL } from "@/lib/moviebox";

export const dynamic = "force-dynamic";

function safeFilePart(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9 _.-]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 90) || "Kitsune video";
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const subjectId = params.get("subject_id") || "";
  const detailPath = params.get("detail_path") || "";
  const se = params.get("se") || "0";
  const ep = params.get("ep") || "0";
  const res = params.get("res") || "";
  const title = safeFilePart(params.get("title") || "Kitsune video");
  const episodeTitle = safeFilePart(params.get("episode_title") || "Video");

  if (!subjectId || !detailPath || !res) {
    return new Response("subject_id, detail_path and res are required", { status: 400 });
  }

  const query = new URLSearchParams({ detail_path: detailPath, se, ep, res });
  const target = `${MOVIEBOX_API_BASE_URL}/api/stream/${encodeURIComponent(subjectId)}/proxy?${query.toString()}`;

  try {
    const upstream = await fetch(target, {
      method: "GET",
      cache: "no-store",
      redirect: "follow",
      headers: { Accept: "video/mp4,video/*,application/octet-stream,*/*" },
      signal: AbortSignal.timeout(30000),
    });

    if (!upstream.ok || !upstream.body) {
      const message = await upstream.text().catch(() => "");
      return new Response(message || "MovieBox download is not available for this selection", {
        status: upstream.status || 502,
      });
    }

    const fileName = `${title} - ${episodeTitle} - ${safeFilePart(res)}.mp4`;
    const headers = new Headers({
      "Content-Type": upstream.headers.get("content-type") || "video/mp4",
      "Content-Disposition": `attachment; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Access-Control-Allow-Origin": "*",
    });
    for (const name of ["content-length", "accept-ranges", "content-range"]) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }

    return new Response(upstream.body, { status: 200, headers });
  } catch (error: any) {
    return new Response(error?.message || "MovieBox download request failed", { status: 502 });
  }
}
