import { fetchAnimeInfo } from "@/lib/anilist";

export const MOVIEBOX_API_BASE_URL = (
  process.env.MOVIEBOX_API_BASE_URL ||
  "https://moviebox-api-railway-test.antideploy.app"
).replace(/\/+$/, "");

type MovieBoxCacheEntry = { expiresAt: number; value: unknown };
const movieBoxCache = new Map<string, MovieBoxCacheEntry>();
const movieBoxInflight = new Map<string, Promise<unknown>>();
const MOVIEBOX_METADATA_TTL_MS = 5 * 60 * 1000;

export async function movieboxGet<T = any>(path: string, timeoutMs = 12000): Promise<T> {
  const url = `${MOVIEBOX_API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const cacheable = path.startsWith("/detail/") || path.startsWith("/search?");
  const now = Date.now();

  if (cacheable) {
    const cached = movieBoxCache.get(url);
    if (cached && cached.expiresAt > now) return cached.value as T;
    const pending = movieBoxInflight.get(url);
    if (pending) return pending as Promise<T>;
  }

  const request = (async () => {
    const response = await fetch(url, {
      cache: "no-store",
      redirect: "follow",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(`MovieBox API ${response.status}: ${body.slice(0, 300)}`);
    }
    const value = await response.json();
    if (cacheable) {
      movieBoxCache.set(url, { value, expiresAt: Date.now() + MOVIEBOX_METADATA_TTL_MS });
      if (movieBoxCache.size > 250) {
        const oldestKey = movieBoxCache.keys().next().value;
        if (oldestKey) movieBoxCache.delete(oldestKey);
      }
    }
    return value;
  })();

  if (cacheable) movieBoxInflight.set(url, request);
  try {
    return await request as T;
  } finally {
    if (cacheable) movieBoxInflight.delete(url);
  }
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

function extractSeasons(resource: any): any[] {
  const candidates = [
    resource?.seasons,
    resource?.seasonList,
    resource?.data?.seasons,
    resource?.metadata?.seasons,
  ];
  return candidates.find((candidate) =>
    Array.isArray(candidate) &&
    candidate.length > 0 &&
    (candidate[0]?.se !== undefined ||
      candidate[0]?.season !== undefined ||
      Array.isArray(candidate[0]?.episodes) ||
      candidate[0]?.maxEp !== undefined ||
      Array.isArray(candidate[0]?.resolutions))
  ) || [];
}

function episodeNumbers(season: any): Array<{ episode: number; title: string }> {
  if (Array.isArray(season?.episodes) && season.episodes.length) {
    return season.episodes
      .map((item: any, index: number) => ({
        episode: Number(item?.ep ?? item?.episode ?? item?.epNum ?? index + 1),
        title: String(item?.name || item?.title || ""),
      }))
      .filter((item: { episode: number }) =>
        Number.isInteger(item.episode) && item.episode > 0
      );
  }

  const maxEp = Number(
    season?.maxEp ??
    season?.episodeCount ??
    season?.episode_count ??
    season?.resolutions?.[0]?.epNum ??
    0
  );
  if (!Number.isInteger(maxEp) || maxEp <= 0) return [];
  return Array.from({ length: Math.min(maxEp, 500) }, (_, index) => ({
    episode: index + 1,
    title: "",
  }));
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

  const searchTitles = Array.from(new Set(titles)).slice(0, 3);
  const searchResults = await Promise.all(
    searchTitles.map((title) =>
      movieboxGet<any>(`/search?q=${encodeURIComponent(title)}&page=1`).catch(() => null),
    ),
  );

  let selected: any = null;
  let selectedScore = 0;
  for (const searchResult of searchResults) {
    for (const item of getArray(searchResult)) {
      const candidate = item?.subject || item;
      const candidateTitle = candidate?.title || candidate?.name;
      const score = titleScore(candidateTitle, titles);
      if (
        (candidate?.subject_id || candidate?.subjectId) &&
        (candidate?.slug || candidate?.detail_path || candidate?.detailPath) &&
        score > selectedScore
      ) {
        selected = candidate;
        selectedScore = score;
      }
    }
  }

    if (!selected || selectedScore < 50) {
    throw new Error(`No confident MovieBox match found for ${titles[0] || anilistId}`);
  }

  const subjectId = String(selected.subject_id || selected.subjectId);
  const detailPath = String(selected.slug || selected.detail_path || selected.detailPath || "");

  if (!detailPath) throw new Error("MovieBox search response did not include a detail slug");

  // The user's MovieBox API exposes /detail/{slug}; seasons live in data.resource.
  const detailResponse = await movieboxGet<any>(`/detail/${encodeURIComponent(detailPath)}`);
  const detail = unwrap(detailResponse);
  const subject = detail?.subject || detail?.data?.subject || {};
  const resource = detail?.resource || detail?.data?.resource || {};
  const resolvedSubjectId = String(subject?.subjectId || subject?.subject_id || subjectId);
  const seasons = extractSeasons(resource);
  const isMovie = media.format === "MOVIE" || (!seasons.length && Number(subject?.subjectType ?? subject?.subject_type) === 1);
  const episodes: MovieBoxEpisode[] = [];

  if (isMovie) {
    episodes.push({
      title: "Movie",
      episodeId: makeEpisodeId(resolvedSubjectId, detailPath, 0, 0, true),
      number: 1,
      isFiller: false,
      hasSub: true,
      hasDub: false,
    });
  } else {
    if (!seasons.length) {
      throw new Error("MovieBox detail response did not contain any season information");
    }

    let displayNumber = 0;
    for (let index = 0; index < seasons.length; index++) {
      const season = seasons[index];
      const seasonNumber = Number(season?.se ?? season?.season ?? season?.seasonNumber) || index + 1;
      for (const item of episodeNumbers(season)) {
        displayNumber++;
        episodes.push({
          title: item.title || (seasons.length > 1
            ? `Season ${seasonNumber} · Episode ${item.episode}`
            : `Episode ${item.episode}`),
          episodeId: makeEpisodeId(resolvedSubjectId, detailPath, seasonNumber, item.episode),
          number: displayNumber,
          isFiller: false,
          hasSub: true,
          hasDub: false,
        });
      }
    }

    if (!episodes.length) {
      throw new Error("MovieBox season metadata did not include episode counts");
    }
  }

  const providerEpisodes = { sub: episodes, dub: [] as MovieBoxEpisode[] };
  return {
    totalEpisodes: episodes.length,
    episodes,
    rawResponse: {
      mappings: { anilistId, subjectId: resolvedSubjectId, detailPath },
      providers: { moviebox: { episodes: providerEpisodes } },
    },
    availableProviders: ["moviebox"],
  };
}
export async function resolveMovieBoxEpisodesBySlug(detailPath: string): Promise<MovieBoxEpisodesPayload> {
  const response = await movieboxGet<any>(`/detail/${encodeURIComponent(detailPath)}`);
  const detail = unwrap(response);
  const subject = detail?.subject || {};
  const resource = detail?.resource || {};
  const subjectId = String(subject?.subjectId || subject?.subject_id || "");
  if (!subjectId) throw new Error("MovieBox detail response did not include a subject ID");

  const seasons = extractSeasons(resource);
  const isMovie = Number(subject?.subjectType ?? subject?.subject_type) === 1 || !seasons.length;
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
    let displayNumber = 0;
    for (let index = 0; index < seasons.length; index++) {
      const season = seasons[index];
      const seasonNumber = Number(season?.se ?? season?.season ?? season?.seasonNumber) || index + 1;
      for (const item of episodeNumbers(season)) {
        displayNumber++;
        episodes.push({
          title: item.title || (seasons.length > 1
            ? `Season ${seasonNumber} · Episode ${item.episode}`
            : `Episode ${item.episode}`),
          episodeId: makeEpisodeId(subjectId, detailPath, seasonNumber, item.episode),
          number: displayNumber,
          isFiller: false,
          hasSub: true,
          hasDub: false,
        });
      }
    }
  }

  if (!episodes.length) throw new Error("MovieBox did not return any playable episodes");
  return {
    totalEpisodes: episodes.length,
    episodes,
    rawResponse: {
      mappings: { anilistId: 0, subjectId, detailPath },
      providers: { moviebox: { episodes: { sub: episodes, dub: [] } } },
    },
    availableProviders: ["moviebox"],
  };
}
