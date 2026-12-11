"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import EpisodeCard from "./common/episode-card";
import { useGetAllEpisodes } from "@/query/get-all-episodes";
import { Episode } from "@/types/episodes";
import { Input } from "./ui/input";

type Props = { animeId: string };

const AnimeEpisodes = ({ animeId }: Props) => {
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [allEpisodes, setAllEpisodes] = useState<Episode[]>([]);
  const [search, setSearch] = useState("");
  const scrollerRef = useRef<HTMLDivElement>(null);
  const { data, isLoading, isError } = useGetAllEpisodes(animeId);

  useEffect(() => {
    if (data?.episodes) setAllEpisodes(data.episodes);
  }, [data]);

  const visibleEpisodes = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return allEpisodes;
    return allEpisodes.filter((episode) =>
      String(episode.number).includes(query) ||
      episode.title.toLowerCase().includes(query) ||
      `episode ${episode.number}`.includes(query)
    );
  }, [allEpisodes, search]);

  const scroll = (direction: "left" | "right") => {
    scrollerRef.current?.scrollBy({
      left: direction === "left" ? -280 : 280,
      behavior: "smooth",
    });
  };

  return (
    <div className="w-full min-w-0">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search episode number..."
            className="h-11 w-full border-white/15 bg-[#09090f] pl-10 text-white"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-20 w-32 shrink-0 animate-pulse rounded-lg bg-slate-800" />
          ))}
        </div>
      ) : visibleEpisodes.length > 0 ? (
        <div className="relative">
          <button
            type="button"
            aria-label="Scroll episodes left"
            onClick={() => scroll("left")}
            className="absolute -left-2 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#09090f]/95 text-white shadow-lg sm:-left-3"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div
            ref={scrollerRef}
            className="flex w-full snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-1 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {visibleEpisodes.map((episode) => (
              <div key={episode.episodeId} className="w-[132px] shrink-0 snap-start sm:w-[150px]">
                <EpisodeCard
                  episode={episode}
                  animeId={animeId}
                  variant="list"
                  className="min-h-[76px] w-full"
                />
                <p className="mt-1 text-center text-xs font-semibold text-gray-400">
                  Episode {episode.number}
                </p>
              </div>
            ))}
          </div>
          <button
            type="button"
            aria-label="Scroll episodes right"
            onClick={() => scroll("right")}
            className="absolute -right-2 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#09090f]/95 text-white shadow-lg sm:-right-3"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      ) : (
        <div className="rounded-lg bg-slate-900/70 px-4 py-8 text-center text-gray-300">
          {isError ? "Episodes load nahi ho paaye. Thodi der baad dobara try karein." : search ? "No matching episodes" : "No episodes available for this title."}
        </div>
      )}
    </div>
  );
};

export default AnimeEpisodes;
