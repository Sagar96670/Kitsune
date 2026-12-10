import { NextRequest } from "next/server";
import { MOVIEBOX_API_BASE_URL } from "@/lib/moviebox";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const subjectId = params.get("subject_id") || "";
  const detailPath = params.get("detail_path") || "";
  const se = params.get("se") || "1";
  const ep = params.get("ep") || "1";
  const res = params.get("res") || "best";
  if (!subjectId || !detailPath) {
    return new Response("subject_id and detail_path are required", { status: 400 });
  }

  const query = new URLSearchParams({ detail_path: detailPath, se, ep, res });
  const target = `${MOVIEBOX_API_BASE_URL}/api/stream/${encodeURIComponent(subjectId)}/proxy?${query.toString()}`;
  try {
    const headers = new Headers();
    const range = request.headers.get("range");
    if (range) headers.set("Range", range);
    const upstream = await fetch(target, {
      method: "GET",
      headers,
      cache: "no-store",
      redirect: "follow",
    });
    const responseHeaders = new Headers();
    for (const name of ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified", "cache-control"]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    responseHeaders.set("Access-Control-Allow-Origin", "*");
    return new Response(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (error: any) {
    return new Response(error?.message || "MovieBox stream proxy failed", { status: 502 });
  }
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Range, Content-Type",
    },
  });
}
