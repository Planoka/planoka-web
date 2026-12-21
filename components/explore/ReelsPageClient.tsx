"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, RefreshCw } from "lucide-react";
import { DiscoverFeed } from "@/components/explore/DiscoverFeed";
import { CategoryFilter } from "@/components/explore/CategoryFilter";
import { isEligibleReelItem, useReelsFeed } from "@/hooks/useReels";
import { getApiErrorMessage } from "@/lib/api";
import ReelsLoading from "@/app/[locale]/reels/loading";

export default function ReelsPageClient() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("explore");
  const {
    items,
    resumeIndex,
    saveWindowAt,
    isLoading,
    authRequired,
    isError,
    error,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    startNewSession,
  } = useReelsFeed();
  const [selectedCategory, setSelectedCategory] = useState("all");

  const filteredReels = useMemo(() => {
    const validReels = items.filter(isEligibleReelItem);
    if (selectedCategory === "all") return validReels;
    return validReels.filter(
      (item) =>
        item.categories?.some((c) => c.id === selectedCategory || c.slug === selectedCategory) ||
        item.categoryIds?.includes(selectedCategory)
    );
  }, [items, selectedCategory]);

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(`/${locale}/plans`);
    }
  };

  return (
    <div className="relative h-[calc(100dvh-var(--layout-bottom-bar-height)-env(safe-area-inset-bottom))] w-full bg-black md:h-dvh">
      <div className="absolute top-[calc(env(safe-area-inset-top)+0.75rem)] right-0 left-0 z-40 px-12 md:top-5 md:right-auto md:left-1/2 md:w-full md:max-w-[440px] md:-translate-x-1/2 md:px-2">
        <CategoryFilter
          selected={selectedCategory}
          onSelect={setSelectedCategory}
          variant="glass"
        />
      </div>

      {isLoading && filteredReels.length === 0 ? (
        <ReelsLoading />
      ) : authRequired ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-4 px-6 text-center text-white">
          <p className="max-w-sm text-sm text-white/80">
            {t("signInToDiscoverReels")}
          </p>
          <Link
            href={`/${locale}/sign-in`}
            className="interactive-btn rounded-full bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-white"
          >
            {t("signIn")}
          </Link>
        </div>
      ) : isError && filteredReels.length === 0 ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-4 px-6 text-center text-white">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/20 text-red-400">
            <AlertCircle className="h-7 w-7" />
          </div>
          <p className="max-w-sm text-sm text-white/80">
            {getApiErrorMessage(
              error,
              t("reelsLoadFailed")
            )}
          </p>
          <button
            type="button"
            onClick={() => startNewSession()}
            className="interactive-btn inline-flex items-center gap-2 rounded-full bg-white/15 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur-md hover:bg-white/25"
          >
            <RefreshCw className="h-4 w-4" />
            {t("retry")}
          </button>
        </div>
      ) : (
        <DiscoverFeed
          key={selectedCategory}
          reels={filteredReels}
          initialIndex={selectedCategory === "all" ? resumeIndex : 0}
          onActiveIndexChange={selectedCategory === "all" ? saveWindowAt : undefined}
          hasMore={hasNextPage}
          isLoadingMore={isFetchingNextPage}
          onLoadMore={() => {
            if (hasNextPage && !isFetchingNextPage) {
              void fetchNextPage();
            }
          }}
          onNewSession={startNewSession}
          onBack={handleBack}
        />
      )}
    </div>
  );
}
