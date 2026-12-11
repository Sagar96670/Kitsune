"use client";

import React, { useEffect, useState } from "react";
import { useAnimeStore } from "@/store/anime-store";
import dynamic from "next/dynamic";

const KitsunePlayer = dynamic(() => import("@/components/kitsune-player"), {
  ssr: false,
});
import { useGetEpisodeData } from "@/query/get-episode-data";
import {
  AlertCircle,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";

import { useGetAllEpisodes } from "@/query/get-all-episodes";
import useBookMarks from "@/hooks/use-get-bookmark";
import { useGetSourceAvailable } from "@/query/get-source-available";

const VideoPlayerSection = () => {
  const searchParams = useSearchParams();
  const animeIdParam = searchParams.get("anime") || "";
  const epParam = searchParams.get("ep");
  const episodeIdParam = searchParams.get("episode") || "";
  const { selectedEpisode, setSelectedEpisode, anime } = useAnimeStore();

  const { data: isSourceAvailable } = useGetSourceAvailable();
  const { data: allEpisodesData, isLoading: isLoadingEpisodes } =
    useGetAllEpisodes(animeIdParam);

  // Match episode number from ?ep= parameter if present
  const targetEpByNumber =
    epParam && allEpisodesData?.episodes
      ? allEpisodesData.episodes.find((e) => e.number === Number(epParam))
      : null;

  // Resolve active episode ID prioritizing selectedEpisode or ?ep= parameter
  const activeEpisodeId =
    selectedEpisode ||
    targetEpByNumber?.episodeId ||
    episodeIdParam ||
    allEpisodesData?.episodes?.[0]?.episodeId ||
    "";

  // Sync selectedEpisode in store when ?ep= parameter changes
  useEffect(() => {
    if (!targetEpByNumber?.episodeId) return;
    const parts = (selectedEpisode || "").replace(/^\//, "").split("/");
    const selEpNum = parts[4] ? Number(parts[4].split("-").pop()) : Number(selectedEpisode);
    if (!selectedEpisode || selEpNum !== targetEpByNumber.number) {
      const providers = allEpisodesData?.rawResponse?.providers || {};
      const curProv = parts[1];
      const curCat = (parts[3] === "dub" ? "dub" : "sub") as "sub" | "dub";
      const matchInCurProv = curProv
        ? providers[curProv]?.episodes?.[curCat]?.find(
            (e: any) => Number(e.number) === targetEpByNumber.number,
          )
        : null;
      setSelectedEpisode(matchInCurProv?.episodeId || matchInCurProv?.id || targetEpByNumber.episodeId);
      setUseFallback(false);
    }
  }, [
    targetEpByNumber?.episodeId,
    targetEpByNumber?.number,
    selectedEpisode,
    allEpisodesData?.rawResponse?.providers,
    setSelectedEpisode,
  ]);

  const [useFallback, setUseFallback] = useState<boolean>(false);
  const [failedEpisodeIds, setFailedEpisodeIds] = useState<Set<string>>(new Set());

  const { data: episodeData, isLoading: isLoadingData } = useGetEpisodeData(
    activeEpisodeId,
    animeIdParam,
    !useFallback && activeEpisodeId.includes("watch/"),
  );

  const [autoSkip, setAutoSkip] = useState<boolean>(true);
  const [preferredCategory, setPreferredCategory] = useState<"sub" | "dub">("sub");

  const { createOrUpdateBookMark, syncWatchProgress } = useBookMarks({
    animeID: animeIdParam,
    populate: false,
  });

  const fallbackBookmarkIdRef = React.useRef<string | null>(null);
  const fallbackWatchedRecordIdRef = React.useRef<string | null>(null);
  const lastSyncedTimeRef = React.useRef<number>(0);

  useEffect(() => {
    const storedSkip = localStorage.getItem("autoSkip");
    if (storedSkip !== null) setAutoSkip(storedSkip === "true");

    const storedCategory = localStorage.getItem("preferredCategory");
    if (storedCategory === "sub" || storedCategory === "dub") {
      setPreferredCategory(storedCategory);
    }
  }, []);

  function onHandleAutoSkipChange(value: boolean) {
    setAutoSkip(value);
    localStorage.setItem("autoSkip", JSON.stringify(value));
  }

  // Extract dynamic providers from EpisodeResponse
  const rawProviders = React.useMemo(
    () => allEpisodesData?.rawResponse?.providers || {},
    [allEpisodesData?.rawResponse?.providers],
  );
  const providerNames = React.useMemo(
    () => Object.keys(rawProviders),
    [rawProviders],
  );

  // Cleanly extract active provider, category, and episode number
  const cleanParts = activeEpisodeId.replace(/^\//, "").split("/");
  const currentProviderName = cleanParts[1] || providerNames[0] || "";
  const activeCategory: "sub" | "dub" =
    cleanParts[3] === "dub" ? "dub" : "sub";

  const parsedEpFromSlug = cleanParts[4]
    ? Number.parseInt(cleanParts[4].split("-").pop() || "", 10)
    : NaN;
  const currentEpNumber =
    allEpisodesData?.episodes?.find((e) => e.episodeId === activeEpisodeId)
      ?.number ||
    (Number.isFinite(parsedEpFromSlug) && parsedEpFromSlug > 0
      ? parsedEpFromSlug
      : Number(epParam) || 1);

  // Reset failed providers when switching to a different episode number
  useEffect(() => {
    setFailedEpisodeIds(new Set());
  }, [currentEpNumber, animeIdParam]);

  // Synchronize activeEpisodeId category with preferredCategory ("sub" or "dub")
  useEffect(() => {
    if (!providerNames.length || !activeEpisodeId.includes("watch/")) return;

    const slugCategory = cleanParts[3] === "dub" ? "dub" : "sub";
    if (slugCategory !== preferredCategory) {
      for (const pName of providerNames) {
        const pData = rawProviders[pName]?.episodes?.[preferredCategory] || [];
        const targetEp = pData.find(
          (ep: any) => Number(ep.number) === currentEpNumber,
        );
        if (targetEp?.episodeId || targetEp?.id) {
          setSelectedEpisode(targetEp.episodeId || targetEp.id);
          break;
        }
      }
    }
  }, [
    currentEpNumber,
    preferredCategory,
    providerNames,
    rawProviders,
    activeEpisodeId,
    cleanParts,
    setSelectedEpisode,
  ]);

  // Try next available provider when current provider fails or returns 0 streams
  const tryNextProviderOrFallback = React.useCallback(() => {
    const nextFailed = new Set(failedEpisodeIds);
    if (activeEpisodeId) nextFailed.add(activeEpisodeId);
    setFailedEpisodeIds(nextFailed);

    for (const pName of providerNames) {
      const pData = rawProviders[pName]?.episodes?.[activeCategory] || [];
      const candidate = pData.find(
        (ep: any) => Number(ep.number) === currentEpNumber,
      );
      const candidateId = candidate?.episodeId || candidate?.id;
      if (candidateId && !nextFailed.has(candidateId)) {
        setSelectedEpisode(candidateId);
        return;
      }
    }
    setUseFallback(true);
  }, [
    failedEpisodeIds,
    activeEpisodeId,
    providerNames,
    rawProviders,
    activeCategory,
    currentEpNumber,
    setSelectedEpisode,
  ]);

  // Auto-advance if non-loading episodeData returned 0 playable sources
  useEffect(() => {
    if (
      !useFallback &&
      !isLoadingData &&
      activeEpisodeId.includes("watch/") &&
      episodeData &&
      (!episodeData.sources || episodeData.sources.length === 0)
    ) {
      tryNextProviderOrFallback();
    }
  }, [
    useFallback,
    isLoadingData,
    activeEpisodeId,
    episodeData,
    tryNextProviderOrFallback,
  ]);

  const isFallbackActive =
    useFallback ||
    !activeEpisodeId.includes("watch/") ||
    (!isLoadingData && (!episodeData || !episodeData.sources?.length));

  // Listen to postMessage events from Fallback Player iframe (megaplay.buzz)
  useEffect(() => {
    fallbackWatchedRecordIdRef.current = null;
    lastSyncedTimeRef.current = 0;

    if (!isFallbackActive || !animeIdParam || !activeEpisodeId) return;

    let isMounted = true;

    const initBookmark = async () => {
      const animeName = anime?.anime?.info?.name || "Anime";
      const poster = anime?.anime?.info?.poster || "";
      const bId = await createOrUpdateBookMark(
        animeIdParam,
        animeName,
        poster,
        "watching",
        false,
      );
      if (isMounted) {
        fallbackBookmarkIdRef.current = bId;
      }
    };

    initBookmark();

    const handleIframeMessage = async (event: MessageEvent) => {
      let data = event.data;
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch {
          return;
        }
      }

      if (!data || typeof data !== "object") return;

      let currentTime: number | null = null;
      let duration: number | null = null;

      if (typeof data.currentTime === "number") {
        currentTime = data.currentTime;
      } else if (typeof data.time === "number") {
        currentTime = data.time;
      }

      if (typeof data.duration === "number") {
        duration = data.duration;
      }

      const isComplete = data.event === "complete";

      if (currentTime !== null && duration !== null && duration > 0) {
        const now = Math.floor(currentTime);
        if (isComplete || Math.abs(now - lastSyncedTimeRef.current) >= 10) {
          lastSyncedTimeRef.current = now;

          if (fallbackBookmarkIdRef.current) {
            const recordId = await syncWatchProgress(
              fallbackBookmarkIdRef.current,
              fallbackWatchedRecordIdRef.current,
              {
                episodeId: activeEpisodeId,
                episodeNumber: Number(currentEpNumber) || 1,
                current: currentTime,
                duration: duration,
              },
            );
            if (recordId && isMounted) {
              fallbackWatchedRecordIdRef.current = recordId;
            }
          }
        }
      }
    };

    window.addEventListener("message", handleIframeMessage);
    return () => {
      isMounted = false;
      window.removeEventListener("message", handleIframeMessage);
    };
  }, [
    isFallbackActive,
    activeEpisodeId,
    animeIdParam,
    anime,
    currentEpNumber,
    createOrUpdateBookMark,
    syncWatchProgress,
  ]);

  const handleProviderSelect = (pName: string, category: "sub" | "dub") => {
    setPreferredCategory(category);
    localStorage.setItem("preferredCategory", category);
    setUseFallback(false);

    const pData = rawProviders[pName]?.episodes?.[category] || [];
    const targetEp =
      pData.find((ep: any) => Number(ep.number) === currentEpNumber) || pData[0];
    const targetEpisodeId = targetEp?.episodeId || targetEp?.id;
    if (targetEpisodeId) {
      setFailedEpisodeIds((prev) => {
        const next = new Set(prev);
        next.delete(targetEpisodeId);
        return next;
      });
      setSelectedEpisode(targetEpisodeId);
    }
  };

  if (!activeEpisodeId || isLoadingEpisodes || (isLoadingData && !useFallback)) {
    return (
      <div className="h-auto aspect-video lg:max-h-[calc(100vh-150px)] min-h-[20vh] sm:min-h-[30vh] md:min-h-[40vh] lg:min-h-[60vh] w-full animate-pulse bg-slate-800 rounded-xl"></div>
    );
  }

  const subProvidersForEp = providerNames.filter((pName) =>
    (rawProviders[pName]?.episodes?.sub || []).some(
      (ep: any) => Number(ep.number) === currentEpNumber,
    ),
  );
  const dubProvidersForEp = providerNames.filter((pName) =>
    (rawProviders[pName]?.episodes?.dub || []).some(
      (ep: any) => Number(ep.number) === currentEpNumber,
    ),
  );

  const nextAiring = allEpisodesData?.nextAiringEpisode;
  const nextAiringDays = nextAiring
    ? Math.floor(nextAiring.timeUntilAiring / 86400)
    : 0;
  const nextAiringHours = nextAiring
    ? Math.floor((nextAiring.timeUntilAiring % 86400) / 3600)
    : 0;

  return (
    <div className="flex flex-col gap-3 w-full">
      {isFallbackActive || !episodeData ? (
        <div className="relative w-full aspect-video min-h-[20vh] sm:min-h-[30vh] md:min-h-[40vh] lg:min-h-[60vh] max-h-[500px] bg-black overflow-hidden rounded-xl border border-slate-800 flex flex-col items-center justify-center gap-3 text-center p-6">
          <AlertCircle className="h-10 w-10 text-red-400" />
          <p className="font-semibold text-white">Video stream unavailable</p>
          <p className="text-sm text-gray-400">No playable stream was returned for this episode. Try another episode or retry after the source is available.</p>
        </div>
      ) : (
        <KitsunePlayer
          key={`${activeEpisodeId}-${episodeData.sources?.[0]?.url}`}
          episodeInfo={episodeData}
          serversData={{
            episodeId: activeEpisodeId,
            episodeNo: String(currentEpNumber),
            sub: subProvidersForEp.map((p, idx) => ({
              serverId: idx + 1,
              serverName: p,
            })),
            dub: dubProvidersForEp.map((p, idx) => ({
              serverId: idx + 1,
              serverName: p,
            })),
            raw: [],
          }}
          animeInfo={{
            id: String(animeIdParam || anime?.anime?.info?.id || "0"),
            title: anime?.anime?.info?.name || "Anime",
            image: anime?.anime?.info?.poster || "",
          }}
          subOrDub={activeCategory}
          autoSkip={autoSkip}
          onError={tryNextProviderOrFallback}
        />
      )}

      {nextAiring && nextAiring.timeUntilAiring > 0 && (
        <Alert className="border-indigo-800/80 bg-indigo-950/40 text-indigo-200 rounded-xl">
          <AlertCircle className="h-4 w-4 text-indigo-400" />
          <AlertTitle className="font-bold">
            Episode {nextAiring.episode} Airing Soon
          </AlertTitle>
          <AlertDescription className="text-xs text-indigo-200/80 mt-1">
            Next episode airs in{" "}
            {nextAiringDays > 0 ? `${nextAiringDays}d ` : ""}
            {nextAiringHours}h.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
};

export default VideoPlayerSection;
