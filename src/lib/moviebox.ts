import { fetchAnimeInfo } from "@/lib/anilist";

export const MOVIEBOX_API_BASE_URL = (
  process.env.MOVIEBOX_API_BASE_URL ||
  "https://moviebox-api-railway-test.antideploy.app"
).replace(/\/+$/, "");

export async function movieboxGet<T = any>(path: string): Promise<T> {
  const response = await fetch(`${MOVIEBOX_API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`, {
    cache: "no-store",
    redirect: "follow",
    headers: { Accept: "application/json" },
  });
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
      const score = words.size ? Math.round((matches / words.size) * 60) : 0;
      best = Math.max(best, score);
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

function getDetailData(detail: any): any {
  return detail?.data || detail?.result?.data || detail?.result || detail || {};
}

function getSeasonList(detail: any): any[] {
  const data = getDetailData(detail);
  const resource = data?.resource || data?.subject?.resource || data?.data?.resource || {};
  const seasons = resource?.seasons || resource?.seasonList || resource?.data?.seasons || [];
  return Array.isArray(seasons) ? seasons : [];
}

function episodeNumber(item: any): number {
  return Number(item?.ep ?? item?.episode ?? item?.epNum ?? item?.number ?? item?.index) || 0;
}

function makeEpisodeId(subjectId: string, detailPath: string, season: number, episode: number): string {
  const query = new URLSearchParams({ detail_path: detailPath, se: String(season) });
  return `/watch/moviebox/${encodeURIComponent(subjectId)}/sub/${episode}?${query.toString()}`;
}

export async function resolveMovieBoxEpisodes(anilistId: number): Promise<MovieBoxEpisodesPayload> {
  const media = await fetchAnimeInfo(anilistId);
  if (!media) throw new Error(`AniList anime ${anilistId} was not found`);

  const titles = [
    media.title?.english,
    media.title?.romaji,
    media.title?.native,
    ...(media.synonyms || []),
  ].filter((v): v is string => Boolean(v));

  let selected: any = null;
  let selectedScore = 0;
  for (const title of titles) {
    const result = await movieboxGet<any>(`/search?q=${encodeURIComponent(title)}&page=1`);
    const items = Array.isArray(result?.items) ? result.items : [];
    for (const item of items) {
      const score = titleScore(item?.name || item?.title, titles);
      if (item?.subject_id && item?.slug && score > selectedScore) {
        selected = item;
        selectedScore = score;
      }
    }
    if (selectedScore >= 100) break;
  }

  if (!selected || selectedScore < 50) {
    throw new Error(`No confident MovieBox match found for ${titles[0] || anilistId}`);
  }

  const detail = await movieboxGet<any>(`/detail/${encodeURIComponent(selected.slug)}`);
  const data = getDetailData(detail);
  const subjectType = Number(data?.subject?.subjectType);
  const isSeries = subjectType === 2 || subjectType === 7;
  const episodes: MovieBoxEpisode[] = [];

  if (!isSeries && media.format === "MOVIE") {
    episodes.push({
      title: "Movie",
      episodeId: makeEpisodeId(String(selected.subject_id), selected.slug, 0, 0),
      number: 1,
      isFiller: false,
      hasSub: true,
      hasDub: false,
    });
  } else {
    const seasons = getSeasonList(detail);
    for (let index = 0; index < seasons.length; index++) {
      const season = seasons[index];
      const seasonNumber = Number(season?.se) || index + 1;
      const seasonEpisodes = Array.isArray(season?.episodes) ? season.episodes : [];
      const numbers = seasonEpisodes.map(episodeNumber).filter((n: number) => n > 0);
      if (numbers.length) {
        for (const item of seasonEpisodes) {
          const number = episodeNumber(item);
          if (!number) continue;
          episodes.push({
            title: item?.title || item?.name || `Episode ${number}`,
            episodeId: makeEpisodeId(String(selected.subject_id), selected.slug, seasonNumber, number),
            number,
            isFiller: false,
            hasSub: true,
            hasDub: false,
          });
        }
      } else {
        const maxEp = Number(season?.maxEp) || 0;
        for (let number = 1; number <= Math.min(maxEp, 500); number++) {
          episodes.push({
            title: `Episode ${number}`,
            episodeId: makeEpisodeId(String(selected.subject_id), selected.slug, seasonNumber, number),
            number,
            isFiller: false,
            hasSub: true,
            hasDub: false,
          });
        }
      }
    }

    if (!episodes.length) {
      const count = Number(media.episodes) || 0;
      for (let number = 1; number <= Math.min(count, 500); number++) {
        episodes.push({
          title: `Episode ${number}`,
          episodeId: makeEpisodeId(String(selected.subject_id), selected.slug, 1, number),
          number,
          isFiller: false,
          hasSub: true,
          hasDub: false,
        });
      }
    }
  }

  const providerEpisodes = { sub: episodes, dub: [] as MovieBoxEpisode[] };
  return {
    totalEpisodes: episodes.length,
    episodes,
    rawResponse: {
      mappings: { anilistId, subjectId: String(selected.subject_id), detailPath: selected.slug },
      providers: { moviebox: { episodes: providerEpisodes } },
    },
    availableProviders: ["moviebox"],
  };
}
