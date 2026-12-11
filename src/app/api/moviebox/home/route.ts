import { NextResponse } from "next/server";
import { movieboxGet } from "@/lib/moviebox";
import { isAnimeContent } from "@/lib/anime-only";

export const revalidate = 300;

export async function GET() {
  try {
    const data = await movieboxGet<any>("/home", 15000);
    const payload = data?.data ?? data;
    const sections = (Array.isArray(payload?.sections) ? payload.sections : [])
      .map((section: any) => {
        const sectionName = String(section?.section || section?.title || "");
        const items = (Array.isArray(section?.items) ? section.items : [])
          .filter((item: any) => isAnimeContent(item, sectionName));
        return { ...section, items, count: items.length };
      })
      .filter((section: any) => section.items.length > 0);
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
