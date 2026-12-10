import { GET_ANIME_DETAILS } from "@/constants/query-keys";
import { api } from "@/lib/api";
import { IAnimeDetails } from "@/types/anime-details";
import { useQuery } from "@tanstack/react-query";

const getAnimeDetails = async (slug: string): Promise<IAnimeDetails> => {
  const response = await api.get<any>(`/moviebox/detail/${encodeURIComponent(slug)}`);
  const payload = response.data?.data ?? response.data;
  const subject = payload?.subject ?? {};
  const resource = payload?.resource ?? {};
  const poster = subject?.cover?.url || subject?.coverUrl || "";
  const title = subject?.title || "Untitled";
  const stars = Array.isArray(payload?.stars) ? payload.stars : [];
  const genres = Array.isArray(subject?.genres)
    ? subject.genres
    : String(subject?.genre || "").split(/[,/]/).map((value: string) => value.trim()).filter(Boolean);
  const seasons = [
    resource?.seasons,
    resource?.seasonList,
    resource?.data?.seasons,
    resource?.metadata?.seasons,
  ].find((value) => Array.isArray(value) && value.length) || [];
  const episodeCount = seasons.reduce((total: number, season: any) => {
    if (Array.isArray(season?.episodes)) return total + season.episodes.length;
    return total + Number(season?.maxEp || season?.episodeCount || season?.episode_count || 0);
  }, 0);
  const rating = subject?.imdbRatingValue ? String(subject.imdbRatingValue) : "N/A";
  const releaseDate = String(subject?.releaseDate || "");
  const dubs = Array.isArray(subject?.dubs) ? subject.dubs : [];
  const languages = Array.from(new Set([
    ...dubs.map((dub: any) => typeof dub === "string"
      ? dub
      : dub?.language || dub?.lang || dub?.name || dub?.audioLang || dub?.audio_language || ""),
    ...(Array.isArray(subject?.languages) ? subject.languages : []),
    ...(subject?.language ? [subject.language] : []),
  ].map((language: any) => String(language || "").trim()).filter(Boolean)));

  return {
    anime: {
      info: {
        id: slug,
        anilistId: 0,
        malId: 0,
        name: title,
        poster,
        bannerImage: subject?.banner?.url || subject?.image?.url || poster,
        description: subject?.description || subject?.introduction || "",
        stats: {
          rating,
          quality: "HD",
          episodes: {
            sub: episodeCount,
            dub: dubs.length ? episodeCount : 0,
          },
          type: Number(subject?.subjectType ?? subject?.subject_type) === 1 ? "MOVIE" : "TV",
          duration: subject?.duration ? String(subject.duration) : "N/A",
        },
        promotionalVideos: subject?.trailer?.videoAddress?.url
          ? [{
              title: "Trailer",
              source: subject.trailer.videoAddress.url,
              thumbnail: subject.trailer.image?.url || poster,
            }]
          : [],
        charactersVoiceActors: stars.map((star: any, index: number) => ({
          character: {
            id: String(star?.id || index),
            poster: star?.avatar?.url || star?.image?.url || "",
            name: star?.name || "Cast",
            cast: star?.character || "",
          },
          voiceActor: {
            id: "",
            poster: "",
            name: "",
            cast: "",
          },
        })),
      },
      moreInfo: {
        japanese: subject?.originalTitle || "",
        synonyms: Array.isArray(subject?.alias) ? subject.alias.join(", ") : String(subject?.alias || ""),
        aired: releaseDate || "N/A",
        premiered: releaseDate.slice(0, 4) || "N/A",
        duration: subject?.duration ? String(subject.duration) : "N/A",
        status: subject?.status || "N/A",
        malscore: rating,
        genres,
        languages,
        studios: subject?.studio || subject?.director || "N/A",
        producers: Array.isArray(subject?.producers) ? subject.producers : [],
      },
    },
    seasons: [],
    mostPopularAnimes: [],
    relatedAnimes: [],
    recommendedAnimes: [],
  };
};

export const useGetAnimeDetails = (animeId: string) =>
  useQuery({
    queryFn: () => getAnimeDetails(animeId),
    queryKey: [GET_ANIME_DETAILS, "moviebox", animeId],
    enabled: !!animeId,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
