"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { DiscoverFeed } from "@/components/explore/DiscoverFeed";
import { CategoryFilter } from "@/components/explore/CategoryFilter";
import { useReelsFeed } from "@/hooks/useReels";
import { getApiErrorMessage } from "@/lib/api";

export default function ReelsPage() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("explore");
  const {
    items,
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
    const validReels = items.filter((item) => item.reelFormat !== "NONE" && item.media.length > 0);
    if (selectedCategory === "all") return validReels;
    return validReels.filter((item) =>
      item.categories?.some((c) => c.id === selectedCategory || c.slug === selectedCategory)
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
    <div className="relative h-[calc(100dvh-var(--layout-topbar-height)-var(--layout-bottom-bar-height)-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full bg-black md:h-[calc(100dvh-var(--layout-topbar-height)-env(safe-area-inset-top))]">
      {/* Category filters overlay */}
      <div className="absolute top-[calc(env(safe-area-inset-top)+4rem)] right-0 left-0 z-40 md:top-6 md:right-auto md:left-1/2 md:w-full md:max-w-[440px] md:-translate-x-1/2 md:px-2">
        <CategoryFilter
          selected={selectedCategory}
          onSelect={setSelectedCategory}
          variant="glass"
        />
      </div>

      {isLoading && filteredReels.length === 0 ? (
        <div className="flex h-full w-full items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--color-primary)]" />
        </div>
      ) : authRequired ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-4 px-6 text-center text-white">
          <p className="max-w-sm text-sm text-white/80">
            {t("signInToDiscoverReels")}
          </p>
          <Link
            href={`/${locale}/sign-in`}
            className="rounded-full bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-white"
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
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-white transition-transform active:scale-95"
          >
            <RefreshCw className="h-4 w-4" />
            {t("retry")}
          </button>
        </div>
      ) : (
        <DiscoverFeed
          key={selectedCategory}
          reels={filteredReels}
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
