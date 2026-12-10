import { NextResponse } from "next/server";
import { movieboxGet } from "@/lib/moviebox";

export const revalidate = 300;

export async function GET() {
  try {
    const data = await movieboxGet<any>("/home", 15000);
    const payload = data?.data ?? data;
    const sections = Array.isArray(payload?.sections) ? payload.sections : [];
    return NextResponse.json(
      { status: "success", source: "moviebox", sections },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "MovieBox home feed unavailable", sections: [] },
      { status: 502 },
    );
  }
}
