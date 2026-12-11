"use client";
import React, { useState, useEffect } from "react";

import Container from "@/components/container";


import WatchButton from "@/components/watch-button";
import WatchTrailer from "@/components/watch-trailer";
import Select, { ISelectOptions } from "@/components/common/select";
import {
  Ban,
  BookmarkCheck,
  CheckCheck,
  Hand,
  Heart,
  TvMinimalPlay,
  ThumbsUp,
  Share2,
  Download,
  Star,
  X,
} from "lucide-react";
import { useParams } from "next/navigation";
import { useGetAnimeDetails } from "@/query/get-anime-details";
import Loading from "@/app/loading";
import { useAuthStore } from "@/store/auth-store";
import { toast } from "sonner";
import useBookMarks from "@/hooks/use-get-bookmark";
import AnimeSections from "@/components/anime-sections";
import AnimeEpisodes from "@/components/anime-episodes";
import { useGetMovieBoxHome } from "@/query/get-moviebox-home";

const SelectOptions: ISelectOptions[] = [
  {
    value: "plan to watch",
    label: "Plan to Watch",
    icon: BookmarkCheck,
  },
  {
    value: "watching",
    label: "Watching",
    icon: TvMinimalPlay,
  },
  {
    value: "completed",
    label: "Completed",
    icon: CheckCheck,
  },
  {
    value: "on hold",
    label: "On Hold",
    icon: Hand,
  },
  {
    value: "dropped",
    label: "Dropped",
    icon: Ban,
  },
];

const Page = () => {
  const { slug } = useParams();
  const { data: anime, isLoading } = useGetAnimeDetails(slug as string);
  const { data: movieBoxHome, isLoading: homeLoading } = useGetMovieBoxHome();
  const { auth } = useAuthStore();
  const { bookmarks, createOrUpdateBookMark } = useBookMarks({
    animeID: slug as string,
    page: 1,
    per_page: 1,
  });
  const normalizeStatus = (s?: string) =>
    s ? s.toLowerCase().replace(/_/g, " ").trim() : "";

  const [downloadOpen, setDownloadOpen] = useState(false);
  const [downloadLanguageIndex, setDownloadLanguageIndex] = useState(0);
  const [downloadEpisodeIndex, setDownloadEpisodeIndex] = useState(0);
  const [downloadQualities, setDownloadQualities] = useState<string[]>([]);
  const [downloadQuality, setDownloadQuality] = useState("");
  const [downloadLoading, setDownloadLoading] = useState(false);
  const [liked, setLiked] = useState(false);
  const [selected, setSelected] = useState(
    bookmarks?.[0]?.status ? normalizeStatus(bookmarks[0].status) : "",
  );

  useEffect(() => {
    const currentStatus = bookmarks?.[0]?.status;
    if (currentStatus) {
      const normalized = normalizeStatus(currentStatus);
      if (normalized !== selected) {
        setSelected(normalized);
      }
    }
  }, [bookmarks, selected]);

  const handleSelect = async (value: string) => {
    if (!auth) {
      return;
    }
    const previousSelected = selected;
    setSelected(value);

    try {
      await createOrUpdateBookMark(
        slug as string,
        anime?.anime.info.name!,
        anime?.anime.info.poster!,
        value,
      );
    } catch (error) {
      console.log(error);
      setSelected(previousSelected);
      toast.error("Error adding to list", { style: { background: "red" } });
    }
  };

  const downloadInfo = anime?.downloadInfo;
  const downloadLanguages = downloadInfo?.languages || [];
  const currentDownloadLanguage = downloadLanguages[downloadLanguageIndex];
  const downloadEpisodes = downloadInfo?.episodes || [];
  const currentDownloadEpisode = downloadEpisodes[downloadEpisodeIndex];

  useEffect(() => {
    if (!downloadOpen || !currentDownloadLanguage || !currentDownloadEpisode) return;
    let cancelled = false;
    setDownloadQualities([]);
    setDownloadQuality("");
    const query = new URLSearchParams({
      subject_id: currentDownloadLanguage.subjectId,
      detail_path: currentDownloadLanguage.detailPath,
      se: String(currentDownloadEpisode.season),
      ep: String(currentDownloadEpisode.episode),
    });
    fetch(`/api/moviebox/stream?${query.toString()}`)
      .then((response) => response.json())
      .then((payload) => {
        if (cancelled) return;
        const qualities = (payload.streams || []).map((stream: any) => String(stream.quality || "")).filter(Boolean);
        setDownloadQualities(qualities);
        setDownloadQuality(qualities[0] || "");
      })
      .catch(() => { if (!cancelled) setDownloadQualities([]); });
    return () => { cancelled = true; };
  }, [downloadOpen, downloadLanguageIndex, downloadEpisodeIndex, currentDownloadLanguage?.subjectId, currentDownloadLanguage?.detailPath, currentDownloadEpisode?.season, currentDownloadEpisode?.episode]);

  const startDownload = () => {
    if (!currentDownloadLanguage || !currentDownloadEpisode || !downloadQuality) {
      toast.error("Is episode ke liye downloadable quality available nahi hai.");
      return;
    }
    const query = new URLSearchParams({
      subject_id: currentDownloadLanguage.subjectId,
      detail_path: currentDownloadLanguage.detailPath,
      se: String(currentDownloadEpisode.season),
      ep: String(currentDownloadEpisode.episode),
      res: downloadQuality,
      title: anime?.anime.info.name || "Kitsune video",
      episode_title: currentDownloadEpisode.title || (downloadInfo?.isMovie ? "Movie" : `Episode ${currentDownloadEpisode.episode}`),
    });
    window.location.href = `/api/moviebox/download?${query.toString()}`;
    setDownloadLoading(true);
  };

  return isLoading || !anime ? (
    <Loading />
  ) : (
    <div className="relative z-50 min-h-screen w-full overflow-hidden bg-[#08080d]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[620px] scale-110 bg-cover bg-center opacity-35 blur-2xl" style={{ backgroundImage: `url("${anime.anime.info.poster}")` }} />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[680px] bg-gradient-to-b from-black/35 via-[#08080d]/70 to-[#08080d]" />
      <div className="relative z-10 w-full">
        <div className="mx-auto w-full max-w-5xl px-3 pt-4 md:px-6">
          <div className="relative isolate block aspect-video min-h-[190px] w-full overflow-hidden rounded-xl border border-white/10 bg-black shadow-2xl sm:min-h-0">
            {anime.anime.info.promotionalVideos[0]?.source ? (
              <WatchTrailer videoHref={anime.anime.info.promotionalVideos[0].source} inline />
            ) : (
              <img src={anime.anime.info.bannerImage || anime.anime.info.poster} alt={`${anime.anime.info.name} banner`} className="h-full w-full object-cover" />
            )}
          </div>
        </div>
        <Container className="relative z-10 pb-16 pt-6">
          <div className="flex flex-col gap-5">
            <h1 className="text-2xl font-extrabold leading-tight md:text-4xl">{anime.anime.info.name}</h1>
            <div className="flex flex-wrap items-center gap-2">
              {anime.anime.info.stats.rating && anime.anime.info.stats.rating !== "N/A" && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-400/15 px-2.5 py-1.5 text-xs font-semibold text-amber-300"><Star className="size-4 fill-current" /> Rating {anime.anime.info.stats.rating}</span>
              )}
              {anime.anime.moreInfo.premiered && anime.anime.moreInfo.premiered !== "N/A" && (
                <span className="rounded-md bg-white/10 px-2.5 py-1.5 text-xs text-gray-200">{anime.anime.moreInfo.premiered}</span>
              )}
              {anime.anime.moreInfo.languages?.map((language) => <span key={language} className="rounded-md bg-white/10 px-2.5 py-1.5 text-xs text-gray-200">{language.replace(/\s*dub$/i, "")}</span>)}
            </div>
            {!!anime.anime.moreInfo.genres.length && (
              <div className="flex flex-wrap gap-2">{anime.anime.moreInfo.genres.map((genre) => <span key={genre} className="rounded-md bg-white/10 px-2.5 py-1.5 text-xs text-gray-300">{genre}</span>)}</div>
            )}
            <div className="flex flex-wrap gap-3">
              <WatchButton />
              {auth && <Select placeholder="Add to list" value={selected || normalizeStatus(bookmarks?.[0]?.status)} options={SelectOptions} onChange={handleSelect} placeholderIcon={Heart} />}
            </div>
            <div className="grid grid-cols-4 gap-2 border-y border-white/10 py-4">
              <button type="button" onClick={() => { setLiked((value) => !value); toast.success(liked ? "Like removed" : "Liked"); }} className={`flex flex-col items-center gap-1 text-sm ${liked ? "text-pink-400" : "text-gray-200"}`}><ThumbsUp className="size-6" />{liked ? "Liked" : "Like"}</button>
              <button type="button" onClick={() => toast.info(`Rating: ${anime.anime.info.stats.rating || "Not available"}`)} className="flex flex-col items-center gap-1 text-sm text-gray-200"><Star className="size-6" />Rate</button>
              <button type="button" onClick={async () => { const url = window.location.href; try { if (navigator.share) await navigator.share({ title: anime.anime.info.name, url }); else if (navigator.clipboard) { await navigator.clipboard.writeText(url); toast.success("Link copied"); } } catch {} }} className="flex flex-col items-center gap-1 text-sm text-gray-200"><Share2 className="size-6" />Share</button>
              <button type="button" onClick={() => { setDownloadOpen(true); setDownloadLoading(false); }} className="flex flex-col items-center gap-1 text-sm text-gray-200"><Download className="size-6" />Download</button>
            </div>
          </div>
        </Container>
      </div>
      {!downloadInfo?.isMovie && (
        <Container className="relative z-10 pb-8">
          <section className="rounded-xl border border-white/10 bg-[#111119] p-4 sm:p-5">
            <div className="mb-4">
              <h2 className="text-xl font-bold text-white sm:text-2xl">Episodes</h2>
              <p className="mt-1 text-sm text-gray-400">Choose an episode to start watching.</p>
            </div>
            <AnimeEpisodes animeId={String(slug)} />
          </section>
        </Container>
      )}
      <div className="relative z-10 border-t border-white/10 bg-[#08080d] pb-10 pt-7">
        {(movieBoxHome?.sections || [])
          .filter((section) => !/banner|spotlight/i.test(section.section) && section.items.length > 0)
          .slice(0, 4)
          .map((section) => (
            <AnimeSections
              key={`detail-${section.section}`}
              title={section.section}
              animeList={section.items.filter((item) => String(item.slug) !== String(slug))}
              loading={homeLoading}
            />
          ))}
      </div>
      {downloadOpen && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => setDownloadOpen(false)}>
          <div className="w-full max-w-lg rounded-t-2xl border border-white/10 bg-[#15151d] p-5 shadow-2xl sm:rounded-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="mb-5 flex items-center justify-between"><h2 className="text-xl font-bold">Download video</h2><button type="button" aria-label="Close download options" onClick={() => setDownloadOpen(false)} className="rounded-full p-2 hover:bg-white/10"><X className="size-5" /></button></div>
            {!downloadLanguages.length || !downloadEpisodes.length ? (
              <p className="rounded-lg bg-white/5 p-4 text-sm text-gray-300">MovieBox API ne is title ke liye download options nahi bheje.</p>
            ) : (
              <div className="space-y-4">
                <label className="block space-y-2 text-sm text-gray-300"><span>Audio language</span><select value={downloadLanguageIndex} onChange={(event) => { setDownloadLanguageIndex(Number(event.target.value)); setDownloadEpisodeIndex(0); }} className="w-full rounded-lg border border-white/15 bg-[#09090f] p-3 text-white">{downloadLanguages.map((language, index) => <option key={`${language.subjectId}-${index}`} value={index}>{language.name}</option>)}</select></label>
                <label className="block space-y-2 text-sm text-gray-300"><span>{downloadInfo?.isMovie ? "Movie" : "Episode"}</span><select value={downloadEpisodeIndex} onChange={(event) => setDownloadEpisodeIndex(Number(event.target.value))} className="w-full rounded-lg border border-white/15 bg-[#09090f] p-3 text-white">{downloadEpisodes.map((episode, index) => <option key={`${episode.season}-${episode.episode}-${index}`} value={index}>{episode.title}</option>)}</select></label>
                <label className="block space-y-2 text-sm text-gray-300"><span>Video quality</span><select value={downloadQuality} onChange={(event) => setDownloadQuality(event.target.value)} disabled={!downloadQualities.length} className="w-full rounded-lg border border-white/15 bg-[#09090f] p-3 text-white disabled:opacity-50">{downloadQualities.length ? downloadQualities.map((quality) => <option key={quality} value={quality}>{quality}</option>) : <option value="">Loading / quality unavailable</option>}</select></label>
                <button type="button" disabled={!downloadQuality || downloadLoading} onClick={startDownload} className="w-full rounded-xl bg-pink-600 px-4 py-3 font-bold text-white disabled:opacity-50">{downloadLoading ? "Preparing download…" : "Download"}</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );  //eslint-disable-next-line
};

export default Page;
