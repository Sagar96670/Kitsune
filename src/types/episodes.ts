export interface IEpisodes {
  totalEpisodes: number;
  episodes: Episode[];
}

export interface Episode {
  title: string;
  episodeId: string;
  number: number;
  isFiller: boolean;
  hasSub?: boolean;
  hasDub?: boolean;
}

export interface IEpisodeSource {
  headers: {
    Referer: string;
    [key: string]: string;
  };
  subtitles: Track[];
  intro: Intro;
  outro: Outro;
  sources: Source[];
  anilistID: number;
  malID: number;
  moviebox?: {
    subjectId: string;
    detailPath: string;
    season: number;
    episode: number;
    languages: {
      name: string;
      subjectId: string;
      detailPath: string;
      isCurrent: boolean;
    }[];
  };
}

export interface IEpisodeServers {
  episodeId: string;
  episodeNo: string;
  sub: {
    serverId: number;
    serverName: string;
  }[];
  dub: {
    serverId: number;
    serverName: string;
  }[];
  raw: {
    serverId: number;
    serverName: string;
  }[];
}

export interface Track {
  lang: string;
  url: string;
  default?: boolean;
}

export interface Intro {
  start: number;
  end: number;
}

export interface Outro {
  start: number;
  end: number;
}

export interface Source {
  url: string;
  type: string;
  server?: string;
  quality?: string;
  referer?: string;
  headers?: Record<string, string>;
  playlist_key?: string;
}
