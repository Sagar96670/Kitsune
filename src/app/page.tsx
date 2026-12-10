"use client";

import { useMemo } from "react";
import ContinueWatching from "@/components/continue-watching";
import { useGetMovieBoxHome } from "@/query/get-moviebox-home";
import dynamic from "next/dynamic";
import RecentCommentsSection from "@/components/recent-comments-section";

const HeroSection = dynamic(() => import("@/components/hero-section"));
const AnimeSections = dynamic(() => import("@/components/anime-sections"));

export default function Home() {
  const { data, isLoading } = useGetMovieBoxHome();
  const sections = data?.sections || [];

  const banner = useMemo(
    () => sections.find((section) => section.section.toLowerCase() === "banner")?.items || [],
    [sections],
  );
  const contentSections = useMemo(
    () => sections.filter((section) => section.section.toLowerCase() !== "banner" && section.items.length > 0),
    [sections],
  );

  return (
    <div className="flex flex-col bg-[#121212]">
      <HeroSection spotlightAnime={banner} isDataLoading={isLoading} />
      <ContinueWatching loading={false} />
      {contentSections.map((section) => (
        <AnimeSections
          key={section.section}
          title={section.section}
          animeList={section.items}
          loading={isLoading}
        />
      ))}
      { !isLoading && !banner.length && !contentSections.length && (
        <div className="px-6 py-20 text-center text-gray-300">
          MovieBox catalogue is temporarily unavailable. Please try again shortly.
        </div>
      )}
      <RecentCommentsSection />
    </div>
  );
}
