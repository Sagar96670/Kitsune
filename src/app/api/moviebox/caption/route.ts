import { NextRequest } from "next/server";
import { movieboxGet } from "@/lib/moviebox";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const subjectId = params.get("subject_id") || "";
  const detailPath = params.get("detail_path") || "";
  const se = params.get("se") || "0";
  const ep = params.get("ep") || "0";
  const lang = params.get("lang") || "";

  if (!subjectId || !detailPath || !lang) {
    return new Response("subject_id, detail_path and lang are required", { status: 400 });
  }

  try {
    const query = new URLSearchParams({ detail_path: detailPath, se, ep });
    const response = await movieboxGet<any>(
      `/api/stream/${encodeURIComponent(subjectId)}/captions?${query.toString()}`,
    );
    const data = response?.data ?? response;
    const captions = Array.isArray(data?.captions)
      ? data.captions
      : Array.isArray(data) ? data : [];
    const selected = captions.find((caption: any) => {
      const language = String(caption?.language || caption?.lanName || caption?.lan || "");
      return language.toLowerCase() === lang.toLowerCase() ||
        String(caption?.lan || "").toLowerCase() === lang.toLowerCase();
    });

    if (!selected?.url) {
      return new Response("Subtitle track not found", { status: 404 });
    }

    const upstream = await fetch(selected.url, {
      cache: "no-store",
      redirect: "follow",
      headers: { Accept: "text/vtt, text/plain, */*" },
    });
    if (!upstream.ok) {
      return new Response("Subtitle provider returned an error", { status: upstream.status });
    }

    return new Response(upstream.body, {
      status: 200,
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
