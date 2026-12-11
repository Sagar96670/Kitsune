import { api } from "@/lib/api";
import { ISuggestionAnime, Type } from "@/types/anime";
import { isAnimeContent } from "@/lib/anime-only";
import { useQuery } from "@tanstack/react-query";

const searchAnime = async (q: string): Promise<ISuggestionAnime[]> => {
  if (!q.trim()) return [];
  const response = await api.get<any>("/moviebox/search", {
    params: { q: q.trim(), page: 1 },
  });
  const payload = response.data || {};
  const items = Array.isArray(payload.items) ? payload.items : [];
  return items
    .map((raw: any) => raw?.subject || raw)
    .filter((item: any) => (item?.slug || item?.detailPath) && isAnimeContent(item))
    .slice(0, 8)
    .map((item: any) => ({
      id: String(item.slug || item.detailPath),
      name: String(item.name || item.title || "Untitled"),
      jname: String(item.originalTitle || item.title || ""),
      poster: String(item.poster_url || item.cover?.url || item.image?.url || ""),
      episodes: { sub: 0, dub: 0 },
      type: Number(item.subjectType) === 1 ? Type.Movie : Type.Tv,
      moreInfo: [
        item.releaseDate ? String(item.releaseDate).slice(0, 4) : "",
        item.imdbRatingValue ? `★ ${item.imdbRatingValue}` : "",
      ].filter(Boolean),
    }));
};

export const useSearchAnime = (query: string) =>
  useQuery({
    queryFn: () => searchAnime(query),
    queryKey: ["moviebox-search-suggestions", query],
    enabled: !!query,
    staleTime: 60 * 1000,
  });
