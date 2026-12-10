"use client";
import React, { useState, useEffect } from "react";

import parse from "html-react-parser";
import Container from "@/components/container";
import AnimeCard from "@/components/anime-card";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import WatchButton from "@/components/watch-button";
import { IAnime } from "@/types/anime";
import AnimeCarousel from "@/components/anime-carousel";
import AnimeEpisodes from "@/components/anime-episodes";
import CharacterCard from "@/components/common/character-card";
import { ROUTES } from "@/constants/routes";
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
  BookmarkPlus,
  Play,
} from "lucide-react";
import { useParams } from "next/navigation";
import { useGetAnimeDetails } from "@/query/get-anime-details";
import Loading from "@/app/loading";
import { useAuthStore } from "@/store/auth-store";
import { toast } from "sonner";
import useBookMarks from "@/hooks/use-get-bookmark";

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
  const { auth } = useAuthStore();
  const { bookmarks, createOrUpdateBookMark } = useBookMarks({
    animeID: slug as string,
    page: 1,
    per_page: 1,
  });
  const normalizeStatus = (s?: string) =>
    s ? s.toLowerCase().replace(/_/g, " ").trim() : "";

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

  return isLoading || !anime ? (
    <Loading />
  ) : (
    <div className="w-full z-50">
      <div className="w-full">
        <div className="relative w-full bg-black">
          {anime.anime.info.promotionalVideos[0]?.source ? (
            <WatchTrailer
              videoHref={anime.anime.info.promotionalVideos[0].source}
              inline
            />
          ) : (
            <div className="aspect-video w-full bg-slate-950">
              <img
                src={anime.anime.info.bannerImage || anime.anime.info.poster}
                alt={`${anime.anime.info.name} preview`}
                className="h-full w-full object-cover"
              />
            </div>
          )}
        </div>
      </div>
      <Container className="z-50 md:space-y-10 pb-20">
        <div className="flex flex-col gap-4 pt-6">
          <h1 className="text-2xl md:text-4xl font-extrabold">
            {anime.anime.info.name}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {anime.anime.info.stats.rating && anime.anime.info.stats.rating !== "N/A" && (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-400/15 px-3 py-1 text-amber-300">
                <Star className="size-4 fill-current" /> Rating {anime.anime.info.stats.rating}
              </span>
            )}
            {anime.anime.moreInfo.languages?.map((language) => (
              <span key={language} className="rounded-md bg-white/10 px-3 py-1 text-gray-200">
                {language}
              </span>
            ))}
            {!!anime.anime.moreInfo.genres.length && anime.anime.moreInfo.genres.map((genre) => (
              <span key={genre} className="rounded-md bg-white/10 px-3 py-1 text-gray-300">
                {genre}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap gap-3">
            <WatchButton />
            {auth && (
              <Select
                placeholder="Add to list"
                value={selected || normalizeStatus(bookmarks?.[0]?.status)}
                options={SelectOptions}
                onChange={handleSelect}
                placeholderIcon={Heart}
              />
            )}
          </div>
          <div className="grid grid-cols-4 gap-2 border-y border-white/10 py-4">
            <button type="button" onClick={() => toast.success("Added to likes")} className="flex flex-col items-center gap-1 text-sm text-gray-200">
              <ThumbsUp className="size-6" />
              Like
            </button>
            <button type="button" onClick={() => toast.info(`Rating: ${anime.anime.info.stats.rating || "Not available"}`)} className="flex flex-col items-center gap-1 text-sm text-gray-200">
              <Star className="size-6" />
              Rate
            </button>
            <button type="button" onClick={async () => {
              const url = window.location.href;
              try {
                if (navigator.share) await navigator.share({ title: anime.anime.info.name, url });
                else if (navigator.clipboard) { await navigator.clipboard.writeText(url); toast.success("Link copied"); }
              } catch {}
            }} className="flex flex-col items-center gap-1 text-sm text-gray-200">
              <Share2 className="size-6" />
              Share
            </button>
            <button type="button" onClick={() => toast.info("MovieBox does not provide a downloadable file for this title.")} className="flex flex-col items-center gap-1 text-sm text-gray-200">
              <Download className="size-6" />
              Download
            </button>
          </div>
        </div>
        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="flex items-center justify-start w-fit text-2xl h-fit">
            <TabsTrigger
              value="overview"
              className="md:text-2xl text-lg font-semibold"
            >
              Overview
            </TabsTrigger>

            <TabsTrigger
              value="episodes"
              className="md:text-2xl text-lg font-semibold"
            >
              Episodes
            </TabsTrigger>
            {anime.anime.info.charactersVoiceActors.length > 0 && (
              <TabsTrigger
                value="characters"
                className="md:text-2xl text-lg font-semibold"
              >
                Characters
              </TabsTrigger>
            )}
            {anime.seasons.length > 0 && (
              <TabsTrigger
                value="relations"
                className="md:text-2xl text-lg font-semibold"
              >
                Relations
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent
            value="overview"
            className="w-full grid md:grid-cols-5 grid-cols-1 gap-x-20 gap-y-5 mt-10"
          >
            <div className="col-span-1 flex flex-col gap-5 w-full">
              <h3 className="text-xl font-semibold">Details</h3>
              <div className="grid grid-cols-2 w-full md:text-base text-xs gap-y-2 gap-x-20 md:gap-x-0">
                <h3>Aired</h3>
                <span>{anime.anime.moreInfo.aired}</span>

                <h3>Status</h3>
                <span>{anime.anime.moreInfo.status}</span>

                <h3>Season</h3>
                <span className="capitalize">{}</span>

                <h3>Studios</h3>
                <span>{anime.anime.moreInfo.studios}</span>
              </div>
            </div>
            <div className="col-span-4 flex flex-col gap-5">
              <h3 className="text-xl font-semibold">Description</h3>
              <div className="md:text-base text-xs leading-6 text-gray-300">
                {parse(anime.anime.info.description || "")}
              </div>
            </div>
          </TabsContent>

          <TabsContent
            value="relations"
            className="w-full flex flex-col gap-5 "
          >
            <h3 className="text-xl font-semibold">Relations</h3>
            <div className="grid lg:grid-cols-5 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 2xl:grid-cols-7 w-full gap-5 content-center">
              {anime.seasons.map((relation, idx) => {
                return (
                  !relation.isCurrent && (
                    <AnimeCard
                      key={idx}
                      title={relation.name}
                      subTitle={relation.title}
                      poster={relation.poster}
                      className="self-center justify-self-center"
                      href={`${ROUTES.ANIME_DETAILS}/${relation.id}`}
                    />
                  )
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="episodes" className="flex flex-col gap-5">
            <AnimeEpisodes animeId={anime.anime.info.id} />
          </TabsContent>
          {!!anime.anime.info.charactersVoiceActors.length && (
            <TabsContent
              value="characters"
              className="w-full flex flex-col gap-5 "
            >
              <h3 className="text-xl font-semibold">Anime Characters</h3>
              <div className="grid lg:grid-cols-5 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 2xl:grid-cols-7 w-full gap-5 content-center">
                {anime.anime.info.charactersVoiceActors.map(
                  (character, idx) => {
                    return (
                      <CharacterCard
                        key={idx}
                        character={character}
                        className="self-center justify-self-center"
                      />
                    );
                  },
                )}
              </div>
            </TabsContent>
          )}
        </Tabs>

        {!!anime.recommendedAnimes.length && (
          <AnimeCarousel
            anime={anime.recommendedAnimes as IAnime[]}
            title="Recommended"
            className="pt-20"
          />
        )}
      </Container>
    </div>
  );
  //eslint-disable-next-line
};

export default Page;
