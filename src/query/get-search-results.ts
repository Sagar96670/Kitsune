import { SEARCH_ANIME } from "@/constants/query-keys";
import { api } from "@/lib/api";
import { IAnimeSearch, SearchAnimeParams, Type } from "@/types/anime";
import { MediaList, PaginatedResponse } from "@/types/miruro-api";
import { isAnimeContent } from "@/lib/anime-only";
import { useQuery } from "@tanstack/react-query";

const searchAnime = async (params: SearchAnimeParams): Promise<IAnimeSearch> => {
  const cleanQuery = params.q ? params.q.replace(/^"+|"+$/g, "").trim() : "";
  const page = params.page || 1;
  const res = await api.get<any>("/moviebox/search", {
    params: { q: cleanQuery, page },
  });
  const data = res.data || {};
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const results = rawItems
    .map((raw: any) => raw?.subject || raw)
    .filter((item: any) => (item?.slug || item?.detailPath) && isAnimeContent(item))
    .map((item: any) => ({
      id: String(item.slug || item.detailPath),
      name: String(item.name || item.title || "Untitled"),
      jname: String(item.originalTitle || item.title || item.name || ""),
      poster: String(item.poster_url || item.cover?.url || item.image?.url || ""),
      episodes: { sub: 0, dub: 0 },
      type: item.subjectType === 1 ? Type.Movie : Type.Tv,
    }));

  const total = Number(data.total || rawItems.length);
  return {
    animes: results,
    totalPages: Math.max(1, Math.ceil(total / 20)),
    hasNextPage: results.length >= 20 && results.length < total,
    currentPage: page,
  };
};

export const useGetSearchAnimeResults = (params: SearchAnimeParams) => {
  return useQuery({
    queryFn: () => searchAnime(params),
    queryKey: [SEARCH_ANIME, { ...params }],
  });
};

