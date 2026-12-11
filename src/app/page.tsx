"use client";

import { useMemo } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import ContinueWatching from "@/components/continue-watching";
import { useGetMovieBoxHome } from "@/query/get-moviebox-home";
import dynamic from "next/dynamic";
import RecentCommentsSection from "@/components/recent-comments-section";
import type { MediaList, PaginatedResponse } from "@/types/miruro-api";

const HeroSection = dynamic(() => import("@/components/hero-section"));
const AnimeSections = dynamic(() => import("@/components/anime-sections"));

const GENRE_SHELVES = [
  "Action", "Adventure", "Comedy", "Drama", "Fantasy",
  "Romance", "Sci-Fi", "Mystery", "Horror", "Sports",
  "Supernatural", "Slice of Life",
];

function uniqueAnime(items: MediaList[]): MediaList[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = String(item.subjectId || item.slug || item.id);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function dateValue(item: MediaList): number {
  const raw = (item as any).updatedAt || (item as any).releaseDate || (item as any).publishTime || "";
  const parsed = typeof raw === "number" ? raw : Date.parse(String(raw));
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  return item.seasonYear ? new Date(item.seasonYear, 0, 1).getTime() : 0;
}

function popularityValue(item: MediaList): number {
  const raw = (item as any).views ?? (item as any).viewCount ??
    (item as any).hotScore ?? (item as any).popularity ?? 0;
  const value = Number(raw);
  return Number.isFinite(value) ? value : 0;
}

export default function Home() {
  const { data, isLoading } = useGetMovieBoxHome();

  // Use separate AniList catalogue queries so the editorial shelves are not
  // copied from the same MovieBox homepage feed.
  const topAnimeQuery = useQuery({
    queryKey: ["HOME_TOP_ANIME"],
    queryFn: async () => {
      const response = await api.get<PaginatedResponse<MediaList>>("/popular", {
        params: { page: 1, per_page: 50 },
      });
      return uniqueAnime(response.data.results || []);
    },
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 2,
  });
  const newAnimeQuery = useQuery({
    queryKey: ["HOME_NEW_ANIME"],
    queryFn: async () => {
      const response = await api.get<PaginatedResponse<MediaList>>("/new-anime", {
        params: { page: 1, per_page: 50 },
      });
      return uniqueAnime(response.data.results || []);
    },
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 2,
  });
  const topAnime = useMemo(() => topAnimeQuery.data || [], [topAnimeQuery.data]);
  const topAnimeIds = useMemo(
    () => new Set(topAnime.map((item) => String(item.id))),
    [topAnime],
  );
  const newAnime = useMemo(
    () => (newAnimeQuery.data || []).filter((item) => !topAnimeIds.has(String(item.id))),
    [newAnimeQuery.data, topAnimeIds],
  );

  const allAnimeQuery = useInfiniteQuery({
    queryKey: ["ALL_ANIME_CATALOGUE"],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await api.get<PaginatedResponse<MediaList>>("/search", {
        params: { page: pageParam, per_page: 50 },
      });
      return response.data;
    },
    getNextPageParam: (lastPage) => lastPage.hasNextPage ? lastPage.page + 1 : undefined,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 2,
  });
  const allAnimeCatalogue = useMemo(
    () => uniqueAnime(allAnimeQuery.data?.pages.flatMap((page) => page.results) || []),
    [allAnimeQuery.data],
  );
  const sections = data?.sections || [];

  const banner = useMemo(
    () => sections.find((section) => section.section.toLowerCase() === "banner")?.items || [],
    [sections],
  );

  const shelves = useMemo(() => {
    const catalogueSections = sections.filter((section) => {
      const name = section.section.toLowerCase().trim();
      return name !== "banner" &&
        name !== "top anime" &&
        name !== "new anime" &&
        section.items.length > 0;
    });
    const allAnime = uniqueAnime(catalogueSections.flatMap((section) => section.items));
    const generated: Array<{ section: string; count: number; items: MediaList[] }> = [];
    const addShelf = (section: string, items: MediaList[]) => {
      const unique = uniqueAnime(items);
      if (unique.length) generated.push({ section, count: unique.length, items: unique });
    };

    // Keep the API's own shelves first; add useful editorial shelves from the
    // same anime catalogue without mixing in live-action/movie catalogue data.
    const apiNames = new Set(catalogueSections.map((section) => section.section.toLowerCase()));
    const episodeUpdates = allAnime
      .filter((item) => Number(item.episodes || (item as any).latestEpisode || (item as any).lastEpisode) > 0)
      .sort((a, b) => Number(b.episodes || (b as any).latestEpisode || (b as any).lastEpisode) -
        Number(a.episodes || (a as any).latestEpisode || (a as any).lastEpisode));
    if (episodeUpdates.length) addShelf("Latest Episode Updates", episodeUpdates.slice(0, 18));

    const viral = [...allAnime].filter((item) => popularityValue(item) > 0)
      .sort((a, b) => popularityValue(b) - popularityValue(a));
    if (viral.length) addShelf("Viral Anime", viral.slice(0, 18));

    for (const genre of GENRE_SHELVES) {
      const matches = allAnime.filter((item) =>
        (item.genres || []).some((itemGenre) =>
          itemGenre.toLowerCase().replace(/[-_]/g, " ") === genre.toLowerCase().replace(/[-_]/g, " "),
        ),
      );
      if (matches.length >= 2) addShelf(`${genre} Anime`, matches.slice(0, 18));
    }

    const generatedNames = new Set(generated.map((section) => section.section.toLowerCase()));
    return [
      ...generated,
      ...catalogueSections.filter((section) => !generatedNames.has(section.section.toLowerCase())),
    ];
  }, [sections]);

  return (
    <div className="flex flex-col bg-[#121212]">
      <HeroSection spotlightAnime={banner} isDataLoading={isLoading} />
      <ContinueWatching loading={false} />
      <AnimeSections
        title="Top Anime"
        animeList={topAnime}
        loading={topAnimeQuery.isLoading}
      />
      <AnimeSections
        title="New Anime"
        animeList={newAnime}
        loading={newAnimeQuery.isLoading}
      />
      {shelves.map((section) => (
        <AnimeSections
          key={section.section}
          title={section.section}
          animeList={section.items}
          loading={isLoading}
        />
      ))}
      {!isLoading && !banner.length && !shelves.length && (
        <div className="px-6 py-20 text-center text-gray-300">
          Anime catalogue is temporarily unavailable. Please try again shortly.
        </div>
      )}
      <AnimeSections
        title="All Anime & Anime Movies"
        animeList={allAnimeCatalogue}
        loading={allAnimeQuery.isLoading}
        hasMore={Boolean(allAnimeQuery.hasNextPage)}
        loadingMore={allAnimeQuery.isFetchingNextPage}
        onLoadMore={() => allAnimeQuery.fetchNextPage()}
      />
      <RecentCommentsSection />
    </div>
  );
}
