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
  if (!item?.slug || !item?.subject_id || !item?.name) return null;
  const poster = String(item.poster_url || "");
  const ratingValue = Number(item.rating);
  const rating = Number.isFinite(ratingValue) && ratingValue > 0
    ? Math.round(ratingValue <= 10 ? ratingValue * 10 : ratingValue)
    : null;
  const title = String(item.name);
  const sectionName = section.toLowerCase();
  const format: MediaFormat = sectionName.includes("movie")
    ? "MOVIE"
    : sectionName.includes("animation") || sectionName.includes("anime")
      ? "TV"
      : "TV";
  const year = Number(String(item.year || "").slice(0, 4)) || null;
  return {
    id: Number(item.subject_id) || 0,
    slug: String(item.slug),
    subjectId: String(item.subject_id),
    title: { english: title, romaji: title, native: null },
    coverImage: { large: poster, extraLarge: poster, color: null },
    bannerImage: poster || null,
    format,
    season: null,
    seasonYear: year,
    episodes: null,
    duration: null,
    status: "RELEASING",
    averageScore: rating,
    meanScore: rating,
    popularity: 0,
    favourites: 0,
    genres: item.badge ? [String(item.badge)] : [],
    source: "MovieBox",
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
