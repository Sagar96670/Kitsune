import { GET_ALL_EPISODES } from "@/constants/query-keys";
import { api } from "@/lib/api";
import { resolveApiEndpoint } from "@/lib/local-proxy";
import { Episode, IEpisodes } from "@/types/episodes";
import { EpisodeResponse, NextAiringEpisode } from "@/types/miruro-api";
import { useQuery } from "@tanstack/react-query";

export interface IEpisodesData extends IEpisodes {
  rawResponse?: EpisodeResponse;
  availableProviders?: string[];
  nextAiringEpisode?: NextAiringEpisode | null;
}

const getAllEpisodes = async (animeId: string): Promise<IEpisodesData> => {
  try {
    const endpointUrl = await resolveApiEndpoint(`/episodes/${animeId}`);
    const res = endpointUrl.startsWith("http")
      ? await fetch(endpointUrl).then(async (response) => {
          if (!response.ok) throw new Error(`Episode API returned ${response.status}`);
          return { data: await response.json() };
        })
      : await api.get<EpisodeResponse>(`/episodes/${animeId}`);
    const data: any = res.data;
    const providersMap: Record<string, any> = { ...(data.providers || {}) };
    const providerNames = Object.keys(providersMap).sort((a, b) =>
      a === "moviebox" ? -1 : b === "moviebox" ? 1 : a.localeCompare(b),
    );
    const subEpNumbers = new Set<number>();
    const dubEpNumbers = new Set<number>();

    for (const pName of providerNames) {
      const pData = providersMap[pName]?.episodes;
      pData?.sub?.forEach((episode: any) => subEpNumbers.add(Number(episode.number)));
      pData?.dub?.forEach((episode: any) => dubEpNumbers.add(Number(episode.number)));
    }

    const allEpisodeNumbers = Array.from(new Set([...subEpNumbers, ...dubEpNumbers]))
      .filter((number) => Number.isFinite(number) && number > 0)
      .sort((a, b) => a - b);

    const episodeList: Episode[] = allEpisodeNumbers.map((episodeNumber) => {
      let detail: any = null;
      let episodeId = "";

      for (const providerName of providerNames) {
        const providerEpisodes = providersMap[providerName]?.episodes;
        const subMatch = providerEpisodes?.sub?.find(
          (episode: any) => Number(episode.number) === episodeNumber,
        );
        const dubMatch = providerEpisodes?.dub?.find(
          (episode: any) => Number(episode.number) === episodeNumber,
        );
        const match = subMatch || dubMatch;
        if (match) {
          detail = match;
          episodeId = match.episodeId || match.id || "";
          break;
        }
      }

      return {
        title: detail?.title || `Episode ${episodeNumber}`,
        episodeId: episodeId || String(episodeNumber),
        number: episodeNumber,
        isFiller: Boolean(detail?.isFiller ?? detail?.filler),
        hasSub: subEpNumbers.has(episodeNumber),
        hasDub: dubEpNumbers.has(episodeNumber),
      };
    });

    if (!episodeList.length) {
      return {
        totalEpisodes: 0,
        episodes: [],
        rawResponse: data,
        availableProviders: providerNames,
      };
    }

    const normalizedRawResponse: EpisodeResponse = {
      ...data,
      mappings: data.mappings || { anilistId: Number(animeId) },
      providers: providersMap,
    };
    return {
      totalEpisodes: episodeList.length,
      episodes: episodeList,
      rawResponse: normalizedRawResponse,
      availableProviders: providerNames,
      nextAiringEpisode: data.mappings?.nextAiringEpisode || null,
    };
  } catch (error) {
    console.warn(`MovieBox /episodes lookup failed for AniList ID ${animeId}:`, error);
    return { totalEpisodes: 0, episodes: [], availableProviders: [] };
  }
};

export const useGetAllEpisodes = (animeId: string) =>
  useQuery({
    queryFn: () => getAllEpisodes(animeId),
    queryKey: [GET_ALL_EPISODES, animeId],
    enabled: !!animeId,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
