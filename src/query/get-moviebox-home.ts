import { api } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { MediaList, MediaFormat, PaginatedResponse } from "@/types/miruro-api";

export interface MovieBoxHomeSection {
  section: string;
  count: number;
  items: MediaList[];
}

export interface MovieBoxHomeResponse {
  source: "moviebox";
  sections: MovieBoxHomeSection[];
}

function toMedia(item: any, section: string): MediaList | null {
  const slug = String(item.slug || item.detailPath || item.detail_path || "");
  const subjectId = String(item.subject_id || item.subjectId || item.subjectID || "");
  const title = String(item.name || item.title || item.subjectName || "");
  if (!slug || !subjectId || !title) return null;
  const poster = String(item.poster_url || item.poster || item.cover?.url || item.image?.url || "");
  const ratingValue = Number(item.rating);
  const rating = Number.isFinite(ratingValue) && ratingValue > 0
    ? Math.round(ratingValue <= 10 ? ratingValue * 10 : ratingValue)
    : null;
  const sectionName = section.toLowerCase();
  const format: MediaFormat = Number(item.subjectType ?? item.subject_type) === 1 || sectionName.includes("movie")
    ? "MOVIE"
    : "TV";
  const year = Number(String(item.year || item.releaseDate || "").slice(0, 4)) || null;
  const episodeCount = Number(item.episode_count ?? item.episodeCount ?? item.total_episodes ?? item.totalEpisodes ?? item.maxEp ?? item.latestEpisode ?? item.lastEpisode ?? 0) || null;
  const popularity = Number(item.view_count ?? item.viewCount ?? item.views ?? item.hotScore ?? item.popularity ?? 0) || 0;
  const updatedAt = item.updated_at ?? item.updatedAt ?? item.updateTime ?? item.releaseDate ?? null;
  return {
    id: Number(subjectId) || 0,
    slug,
    subjectId,
    title: { english: title, romaji: title, native: null },
    coverImage: { large: poster, extraLarge: poster, color: null },
    bannerImage: String(item.backdrop_url || item.thumbnail || poster) || null,
    format,
    season: null,
    seasonYear: year,
    episodes: episodeCount,
    duration: null,
    status: "RELEASING",
    averageScore: rating,
    meanScore: rating,
    popularity,
    favourites: 0,
    genres: Array.isArray(item.genres) ? item.genres.map(String) : item.genre ? String(item.genre).split(/[,|]/).map((g: string) => g.trim()).filter(Boolean) : item.badge ? [String(item.badge)] : [],
    source: "MovieBox",
    ...(updatedAt ? { updatedAt } : {}),
    ...(popularity ? { views: popularity } : {}),
    ...(episodeCount ? { latestEpisode: episodeCount } : {}),
    countryOfOrigin: "",
    isAdult: false,
    studios: { nodes: [] },
    nextAiringEpisode: null,
    startDate: { year, month: null, day: null },
    endDate: { year: null, month: null, day: null },
  };
}

const getMovieBoxHome = async (): Promise<MovieBoxHomeResponse> => {
  const response = await api.get<{ sections?: any[] }>("/moviebox/home");
  const sections = (response.data.sections || [])
    .map((section) => ({
      section: String(section.section || "MovieBox"),
      count: Number(section.count || 0),
      items: (Array.isArray(section.items) ? section.items : [])
        .map((item: any) => toMedia(item, String(section.section || "")))
        .filter((item: MediaList | null): item is MediaList => Boolean(item)),
    }))
    .filter((section) => section.items.length > 0);
  return { source: "moviebox", sections };
};

export const useGetMovieBoxHome = () =>
  useQuery({
    queryKey: ["MOVIEBOX_HOME"],
    queryFn: getMovieBoxHome,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 1,
  });
