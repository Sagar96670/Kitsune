import { NextResponse } from "next/server";
import { movieboxGet } from "@/lib/moviebox";
import { isAnimeContent } from "@/lib/anime-only";

export const revalidate = 300;

function unwrap(value: any): any {
  return value?.data ?? value?.result?.data ?? value?.result ?? value ?? {};
}

function sectionItems(section: any): any[] {
  for (const key of ["items", "subjects", "movies", "animes", "results"]) {
    if (Array.isArray(section?.[key])) return section[key];
  }
  return [];
}

function toSections(payload: any): any[] {
  if (Array.isArray(payload)) {
    return [{ section: "Anime", items: payload }];
  }
  if (Array.isArray(payload?.sections)) return payload.sections;
  if (Array.isArray(payload?.items)) return [{ section: "Anime", items: payload.items }];
  if (Array.isArray(payload?.subjects)) return [{ section: "Anime", items: payload.subjects }];
  if (Array.isArray(payload?.movies)) return [{ section: "Anime", items: payload.movies }];
  if (Array.isArray(payload?.results)) return [{ section: "Anime", items: payload.results }];
  return [];
}

function itemKey(item: any): string {
  const subject = item?.subject ?? item;
  return String(subject?.slug || subject?.detailPath || subject?.detail_path ||
    subject?.subject_id || subject?.subjectId || subject?.id || "");
}

export async function GET() {
  try {
    // /animation is the dedicated MovieBox anime catalogue. Do not infer anime
    // from the general home feed alone: that feed is mixed and geo-personalized.
    const [animationResult, homeResult] = await Promise.allSettled([
      movieboxGet<any>("/animation", 18000),
      movieboxGet<any>("/home", 18000),
    ]);

    const animationPayload = animationResult.status === "fulfilled"
      ? unwrap(animationResult.value)
      : null;
    const animationSections = toSections(animationPayload)
      .map((section: any) => ({
        section: String(section?.section || section?.title || section?.name || "Anime"),
        items: sectionItems(section).map((raw: any) => raw?.subject ?? raw),
      }))
      .filter((section: any) => section.items.length > 0);

    const animeItems = animationSections.flatMap((section: any) => section.items);
    const animeKeys = new Set(animeItems.map(itemKey).filter(Boolean));

    // Prefer MovieBox's own featured banner only when its entries are also in
    // the dedicated animation catalogue. Otherwise feature anime catalogue cards.
    const homePayload = homeResult.status === "fulfilled" ? unwrap(homeResult.value) : null;
    const homeSections = toSections(homePayload);
    const homeBanner = homeSections
      .filter((section: any) => /banner|spotlight|featured/i.test(String(section?.section || section?.title || section?.name || "")))
      .flatMap(sectionItems)
      .map((raw: any) => raw?.subject ?? raw)
      .filter((item: any) => animeKeys.has(itemKey(item)));

    const bannerItems = homeBanner.length
      ? homeBanner
      : animeItems.slice(0, 8);

    const sections = [
      ...(bannerItems.length ? [{ section: "Banner", count: bannerItems.length, items: bannerItems }] : []),
      ...animationSections.map((section: any) => ({
        section: section.section,
        count: section.items.length,
        items: section.items,
      })),
    ];

    // Compatibility fallback for API deployments where /animation is not enabled.
    if (!animeItems.length && homePayload) {
      const fallbackSections = homeSections
        .map((section: any) => {
          const name = String(section?.section || section?.title || section?.name || "Anime");
          const items = sectionItems(section).map((raw: any) => raw?.subject ?? raw)
            .filter((item: any) => isAnimeContent(item, name));
          return { section: name, count: items.length, items };
        })
        .filter((section: any) => section.items.length > 0);
      const fallbackItems = fallbackSections.flatMap((section: any) => section.items);
      const fallbackBanner = fallbackItems.slice(0, 8);
      return NextResponse.json(
        { status: "success", source: "moviebox", sections: [
          ...(fallbackBanner.length ? [{ section: "Banner", count: fallbackBanner.length, items: fallbackBanner }] : []),
          ...fallbackSections,
        ] },
        { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
      );
    }

    return NextResponse.json(
      { status: "success", source: "moviebox", sections },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "MovieBox anime catalogue unavailable", sections: [] },
      { status: 502 },
    );
  }
}
