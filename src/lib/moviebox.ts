import { fetchAnimeInfo } from "@/lib/anilist";

export const MOVIEBOX_API_BASE_URL = (
  process.env.MOVIEBOX_API_BASE_URL ||
  "https://moviebox-api-railway-test.antideploy.app"
).replace(/\/+$/, "");

export async function movieboxGet<T = any>(path: string): Promise<T> {
  const response = await fetch(
    `${MOVIEBOX_API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`,
    { cache: "no-store", redirect: "follow", headers: { Accept: "application/json" } },
  );
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`MovieBox API ${response.status}: ${body.slice(0, 300)}`);
  }
  return response.json() as Promise<T>;
}

function cleanTitle(value: unknown): string {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function titleScore(candidate: string, titles: string[]): number {
  const c = cleanTitle(candidate);
  if (!c) return 0;
  let best = 0;
  for (const title of titles) {
    const t = cleanTitle(title);
    if (!t) continue;
    if (c === t) best = Math.max(best, 100);
    else if (c.startsWith(t) || t.startsWith(c)) best = Math.max(best, 82);
    else if (c.includes(t) || t.includes(c)) best = Math.max(best, 72);
    else {
      const words = new Set(t.split(" ").filter((w) => w.length > 2));
      const matches = c.split(" ").filter((w) => w.length > 2 && words.has(w)).length;
      best = Math.max(best, words.size ? Math.round((matches / words.size) * 60) : 0);
    }
  }
  return best;
}

export interface MovieBoxEpisode {
  title: string;
  episodeId: string;
  number: number;
  isFiller: boolean;
  hasSub: boolean;
  hasDub: boolean;
}

export interface MovieBoxEpisodesPayload {
  totalEpisodes: number;
  episodes: MovieBoxEpisode[];
  rawResponse: {
    mappings: { anilistId: number; subjectId: string; detailPath: string };
    providers: Record<string, { episodes: { sub: MovieBoxEpisode[]; dub: MovieBoxEpisode[] } }>;
  };
  availableProviders: string[];
}

function unwrap(value: any): any {
  return value?.data ?? value?.result?.data ?? value?.result ?? value ?? {};
}

function getArray(value: any): any[] {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.items)) return value.items;
  if (Array.isArray(value?.results)) return value.results;
  if (Array.isArray(value?.list)) return value.list;
  if (Array.isArray(value?.data)) return value.data;
  if (Array.isArray(value?.data?.items)) return value.data.items;
  return [];
}

function makeEpisodeId(
  subjectId: string,
  detailPath: string,
  season: number,
  episode: number,
  isMovie = false,
): string {
  const query = new URLSearchParams({
    detail_path: detailPath,
    se: String(season),
    ep: String(episode),
  });
  return `/watch/moviebox/${encodeURIComponent(subjectId)}/sub/${isMovie ? 1 : episode}?${query.toString()}`;
}

export async function resolveMovieBoxEpisodes(anilistId: number): Promise<MovieBoxEpisodesPayload> {
  const media = await fetchAnimeInfo(anilistId);
  if (!media) throw new Error(`AniList anime ${anilistId} was not found`);

  const titles = [
    media.title?.english,
    media.title?.romaji,
    media.title?.native,
    ...(media.synonyms || []),
  ].filter((value): value is string => Boolean(value));

  let selected: any = null;
  let selectedScore = 0;
  for (const title of titles) {
    const searchResult = await movieboxGet<any>(`/search?q=${encodeURIComponent(title)}&page=1`);
    for (const item of getArray(searchResult)) {
      const candidate = item?.subject || item;
      const score = titleScore(candidate?.title || candidate?.name, titles);
      if (candidate?.subject_id && score > selectedScore) {
        selected = candidate;
        selectedScore = score;
      }
    }
    if (selectedScore >= 100) break;
  }

  if (!selected || selectedScore < 50) {
    throw new Error(`No confident MovieBox match found for ${titles[0] || anilistId}`);
  }

  const subjectId = String(selected.subject_id);
  const detail = unwrap(await movieboxGet<any>(`/detail/${encodeURIComponent(subjectId)}`));
  const detailPath = String(
    detail?.detail_path || detail?.detailPath || selected?.detail_path || selected?.detailPath || "",
  );
  if (!detailPath) throw new Error("MovieBox detail response did not include detail_path");

  const subjectType = Number(detail?.subject_type ?? detail?.subjectType ?? selected?.subject_type);
  const isMovie = subjectType === 1 || media.format === "MOVIE";
  const episodes: MovieBoxEpisode[] = [];

  if (isMovie) {
    episodes.push({
      title: "Movie",
      episodeId: makeEpisodeId(subjectId, detailPath, 0, 0, true),
      number: 1,
      isFiller: false,
      hasSub: true,
      hasDub: false,
    });
  } else {
    const episodeResponse = unwrap(await movieboxGet<any>(`/episodes/${encodeURIComponent(subjectId)}`));
    const seasons = getArray(episodeResponse?.seasons ?? episodeResponse);
    let displayNumber = 0;

    for (let index = 0; index < seasons.length; index++) {
      const season = seasons[index];
      const seasonNumber = Number(season?.season ?? season?.se ?? season?.seasonNumber) || index + 1;
      const episodeCount = Number(
        season?.episode_count ?? season?.episodeCount ?? season?.maxEp ?? season?.episodes?.length,
      );
      if (!Number.isFinite(episodeCount) || episodeCount <= 0) continue;

      for (let episode = 1; episode <= Math.min(episodeCount, 500); episode++) {
        displayNumber++;
        episodes.push({
          title: seasons.length > 1
            ? `Season ${seasonNumber} · Episode ${episode}`
            : `Episode ${episode}`,
          episodeId: makeEpisodeId(subjectId, detailPath, seasonNumber, episode),
          number: displayNumber,
          isFiller: false,
          hasSub: true,
          hasDub: false,
        });
      }
    }

    if (!episodes.length) {
      throw new Error("MovieBox did not return any season or episode information");
    }
  }

  const providerEpisodes = { sub: episodes, dub: [] as MovieBoxEpisode[] };
  return {
    totalEpisodes: episodes.length,
    episodes,
    rawResponse: {
      mappings: { anilistId, subjectId, detailPath },
      providers: { moviebox: { episodes: providerEpisodes } },
    },
    availableProviders: ["moviebox"],
  };
}
