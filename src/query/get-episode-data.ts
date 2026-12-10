import { GET_EPISODE_DATA } from "@/constants/query-keys";
import { api } from "@/lib/api";
import { IEpisodeSource, Source, Track } from "@/types/episodes";
import { useQuery } from "@tanstack/react-query";

const emptyEpisode = (): IEpisodeSource => ({
  headers: { Referer: "" },
  subtitles: [],
  intro: { start: 0, end: 0 },
  outro: { start: 0, end: 0 },
  sources: [],
  anilistID: 0,
  malID: 0,
});

const getEpisodeData = async (episodeId: string, animeId: string): Promise<IEpisodeSource> => {
  if (!episodeId.startsWith("/watch/moviebox/")) return emptyEpisode();

  const parsed = new URL(episodeId, "http://kitsune.local");
  const parts = parsed.pathname.split("/");
  const subjectId = decodeURIComponent(parts[3] || "");
  const category = parts[4] || "sub";
  const pathEpisode = Number(parts[5]);
  const queryEpisode = parsed.searchParams.has("ep")
    ? Number(parsed.searchParams.get("ep"))
    : NaN;
  const seasonValue = Number(parsed.searchParams.get("se"));
  const episode = Number.isFinite(queryEpisode)
    ? queryEpisode
    : Number.isFinite(pathEpisode) ? pathEpisode : 1;
  const season = Number.isFinite(seasonValue) ? seasonValue : 1;
  const originalDetailPath = parsed.searchParams.get("detail_path") || "";

  if (!subjectId || !originalDetailPath) return emptyEpisode();

  let selectedSubjectId = subjectId;
  let detailPath = originalDetailPath;
  if (typeof window !== "undefined" && animeId) {
    try {
      const saved = localStorage.getItem(`kitsune:moviebox-language:${animeId}`);
      const preference = saved ? JSON.parse(saved) : null;
      if (preference?.subjectId && preference?.detailPath) {
        selectedSubjectId = String(preference.subjectId);
        detailPath = String(preference.detailPath);
      }
    } catch {
      // Ignore invalid preferences and use the catalogue's default audio.
    }
  }

  const response = await api.get<any>("/moviebox/stream", {
    params: {
      subject_id: selectedSubjectId,
      detail_path: detailPath,
      se: season,
      ep: episode,
      audio: category,
    },
  });
  const data = response.data || {};
  const sources: Source[] = (Array.isArray(data.streams) ? data.streams : [])
    .filter((source: any) => source?.url)
    .map((source: any) => ({
      url: source.url,
      type: source.type || "mp4",
      server: source.server || "MovieBox",
      quality: source.quality || "",
      referer: "",
      headers: {},
    }));

  const subtitles: Track[] = (Array.isArray(data.subtitles) ? data.subtitles : [])
    .filter((track: any) => track?.url)
    .map((track: any) => ({
      lang: track.label || track.lang || "Subtitle",
      url: track.url,
      default: Boolean(track.default),
    }));

  return {
    headers: { Referer: "" },
    subtitles,
    intro: data.intro || { start: 0, end: 0 },
    outro: data.outro || { start: 0, end: 0 },
    sources,
    anilistID: Number(data.anilistId) || 0,
    malID: 0,
    moviebox: data.moviebox,
  };
};

export const useGetEpisodeData = (episodeId: string, animeId: string, enabled: boolean = true) => {
  return useQuery({
    queryFn: () => getEpisodeData(episodeId, animeId),
    queryKey: [GET_EPISODE_DATA, animeId, episodeId],
    refetchOnWindowFocus: false,
    retry: 1,
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
    enabled: !!episodeId && enabled,
  });
};
