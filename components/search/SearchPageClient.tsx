"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createElement, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowUpRight,
  Bookmark,
  Camera,
  Clock3,
  Eye,
  MapPin,
  Play,
  Search,
  Tag,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { useGlobalSearch } from "@/hooks/useSearch";
import { useRecommendedFeed } from "@/hooks/useFeed";
import { useCategories } from "@/hooks/useCategories";
import { CAMEROON_CITIES, SEARCH_FEED_PAGE_SIZE } from "@/lib/constants";
import { getCategoryIcon, getCategoryLabel } from "@/lib/category-meta";
import { getCloudinaryImageUrl, getCloudinaryVideoPoster } from "@/lib/utils";
import type { Category, Plan } from "@/types";

const RECENTS_STORAGE_KEY = "planoka:search:recent";
const MAX_RECENTS = 8;

type SearchTab = "plans" | "users" | "categories" | "cities";

function getPlanThumbnail(plan: Plan): string | null {
  const video = plan.media?.find((item) => item.type === "VIDEO");
  if (video) {
    return (
      getCloudinaryImageUrl(video.posterUrl, 720) ??
      getCloudinaryVideoPoster(video.url) ??
      getCloudinaryImageUrl(plan.image_url, 720) ??
      null
    );
  }
  const photo = plan.media?.find((item) => item.type === "PHOTO");
  return getCloudinaryImageUrl(photo?.url ?? plan.images?.[0] ?? plan.image_url, 720) ?? null;
}

function hasMultiplePhotos(plan: Plan): boolean {
  return (
    (plan.media?.filter((item) => item.type === "PHOTO").length ?? 0) > 1 ||
    (plan.images?.length ?? 0) > 1
  );
}

function hasVideo(plan: Plan): boolean {
  return plan.media_type === "video" || Boolean(plan.media?.some((item) => item.type === "VIDEO"));
}

function SearchPlanTile({ plan, index, locale }: { plan: Plan; index: number; locale: string }) {
  const thumbnail = getPlanThumbnail(plan);
  const isVideo = hasVideo(plan);
  const isMultiPhoto = !isVideo && hasMultiplePhotos(plan);
  const Icon = isVideo ? Play : isMultiPhoto ? Camera : null;
  const category = plan.categories?.[0] ?? plan.category;
  const viewsCount = plan.views_count ?? 0;

  const isLargeTile = Boolean(plan.is_featured) || index % 11 === 0;
  const isTallReelTile = !isLargeTile && isVideo;
  const spanClass = isLargeTile
    ? "col-span-2 row-span-2"
    : isTallReelTile
      ? "row-span-2"
      : "";

  return (
    <Link
      href={`/${locale}/plans/${plan.id}`}
      className={`interactive-card group relative h-full w-full overflow-hidden rounded-xl bg-[var(--color-bg-surface)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] ${spanClass}`}
      aria-label={`${plan.titre} (${viewsCount} ${locale === "en" ? "views" : "vues"})`}
    >
      {thumbnail ? (
        <Image
          src={thumbnail}
          alt=""
          fill
          sizes={isLargeTile ? "(max-width: 640px) 66vw, 480px" : "(max-width: 640px) 33vw, 240px"}
          className="object-cover transition-transform duration-300 group-hover:scale-105"
          unoptimized
        />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-orange-100 to-orange-300 p-3 text-center text-orange-950 dark:from-orange-950 dark:to-orange-800 dark:text-orange-50">
          <Bookmark className="h-6 w-6" aria-hidden="true" />
          <span className="line-clamp-2 text-sm font-semibold">{plan.titre}</span>
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent opacity-90 transition-opacity sm:opacity-75 sm:group-hover:opacity-100" />
      {plan.is_featured && (
        <span className="absolute top-2.5 left-2.5 rounded-full bg-[var(--color-primary)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow">
          {locale === "en" ? "Featured" : "À la une"}
        </span>
      )}
      {Icon && (
        <span className="absolute top-2.5 right-2.5 flex items-center gap-1 rounded-full bg-black/55 px-2 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">
          <Icon className="h-3.5 w-3.5 fill-white text-white" aria-hidden="true" />
          {isVideo && <span>Reel</span>}
        </span>
      )}
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 p-2.5 text-white sm:p-3">
        <span className="line-clamp-2 text-xs font-semibold sm:text-sm">{plan.titre}</span>
        <div className="flex items-center justify-between gap-2 text-[11px] text-white/85">
          {category ? (
            <span className="flex min-w-0 items-center gap-1 truncate">
              <Tag className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{getCategoryLabel(category, locale)}</span>
            </span>
          ) : (
            <span />
          )}
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-black/45 px-1.5 py-0.5 text-[10px] font-medium tabular-nums backdrop-blur-xs">
            <Eye className="h-3 w-3" aria-hidden="true" />
            {viewsCount}
          </span>
        </div>
      </div>
    </Link>
  );
}

function CategoryResult({
  category,
  locale,
  onSelect,
}: {
  category: Category;
  locale: string;
  onSelect: (value: string) => void;
}) {
  const icon = createElement(getCategoryIcon(category.slug), {
    className: "h-5 w-5",
    "aria-hidden": true,
  });
  return (
    <button
      type="button"
      onClick={() => onSelect(getCategoryLabel(category, locale))}
      className="interactive-row flex min-h-14 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-[var(--color-bg-surface)]"
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-bg-surface)] text-[var(--color-primary)]">
        {icon}
      </span>
      <span className="font-medium">{getCategoryLabel(category, locale)}</span>
      <ArrowUpRight className="ml-auto h-4 w-4 text-[var(--color-text-tertiary)]" aria-hidden="true" />
    </button>
  );
}

export default function SearchPageClient() {
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations("searchPage");
  const initialQuery = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(initialQuery);
  const [focused, setFocused] = useState(false);
  const [activeTab, setActiveTab] = useState<SearchTab>("plans");
  const [recents, setRecents] = useState<string[]>([]);
  const [recentsLoaded, setRecentsLoaded] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const {
    data: searchResults,
    isLoading: isSearchLoading,
    isError: isSearchError,
    refetch: refetchSearch,
  } = useGlobalSearch(query, 300);
  const {
    plans,
    isLoading,
    isError,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    refetch: refetchFeed,
  } = useRecommendedFeed(SEARCH_FEED_PAGE_SIZE);
  const { data: categories = [] } = useCategories();

  useEffect(() => {
    const legacyPlanId = searchParams.get("planId");
    if (legacyPlanId) {
      router.replace(`/${locale}/explore?planId=${encodeURIComponent(legacyPlanId)}`);
    }
  }, [locale, router, searchParams]);

  const loadRecents = () => {
    try {
      const saved = window.localStorage.getItem(`${RECENTS_STORAGE_KEY}:${locale}`);
      const parsed: unknown = saved ? JSON.parse(saved) : [];
      setRecents(
        Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : []
      );
    } catch {
      setRecents([]);
    }
    setRecentsLoaded(true);
  };

  const isTyping = query.trim().length >= 2;
  const trendingCategories = categories.slice(0, 5);
  const currentPlans = searchResults?.plans ?? [];
  const availableCities = useMemo(() => searchResults?.cities ?? [], [searchResults?.cities]);
  const users = searchResults?.users ?? [];

  const suggestions = useMemo(() => {
    const allCities = [...new Set([...availableCities, ...CAMEROON_CITIES])];
    return allCities.slice(0, 8);
  }, [availableCities]);

  const storeRecent = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    const next = [
      trimmed,
      ...recents.filter((item) => item.toLowerCase() !== trimmed.toLowerCase()),
    ].slice(0, MAX_RECENTS);
    setRecents(next);
    try {
      window.localStorage.setItem(`${RECENTS_STORAGE_KEY}:${locale}`, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const removeRecent = (value: string) => {
    const next = recents.filter((item) => item !== value);
    setRecents(next);
    try {
      window.localStorage.setItem(`${RECENTS_STORAGE_KEY}:${locale}`, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const clearRecents = () => {
    setRecents([]);
    try {
      window.localStorage.removeItem(`${RECENTS_STORAGE_KEY}:${locale}`);
    } catch {
      // Ignore storage errors
    }
  };

  const selectSuggestion = (value: string) => {
    setQuery(value);
    setActiveTab("plans");
    storeRecent(value);
    setFocused(false);
    inputRef.current?.blur();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (query.trim()) storeRecent(query);
    setFocused(false);
    inputRef.current?.blur();
  };

  useEffect(() => {
    const node = loadMoreRef.current;
    if (!node || !hasNextPage || isFetchingNextPage || isTyping) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void fetchNextPage();
      },
      { rootMargin: "900px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isTyping]);

  const showResults = isTyping;
  const showSuggestions = focused && !isTyping;

  return (
    <main className="mx-auto min-h-[calc(100dvh-var(--layout-topbar-height))] w-full max-w-6xl px-3 pt-4 pb-24 sm:px-6 sm:pb-12">
      <form
        onSubmit={handleSubmit}
        className="sticky top-[calc(var(--layout-topbar-height)+0.5rem)] z-30 mx-auto mb-6 flex min-h-12 max-w-2xl items-center gap-3 rounded-full border border-[var(--color-border)] bg-[var(--color-bg-card)] px-4 shadow-sm focus-within:border-[var(--color-border-strong)]"
      >
        <Search className="h-5 w-5 shrink-0 text-[var(--color-text-secondary)]" aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveTab("plans");
          }}
          onFocus={() => {
            setFocused(true);
            if (!recentsLoaded) loadRecents();
          }}
          onBlur={() => window.setTimeout(() => setFocused(false), 150)}
          placeholder={t("placeholder")}
          aria-label={t("placeholder")}
          className="min-w-0 flex-1 bg-transparent py-3 text-sm text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)] focus:outline-none focus-visible:outline-none"
        />
        {query && (
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              setQuery("");
              setActiveTab("plans");
              inputRef.current?.focus();
            }}
            aria-label={t("clear")}
            className="interactive-icon-btn flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </form>

      {showSuggestions ? (
        <section className="space-y-7">
          {recents.length > 0 && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-base font-semibold">{t("recent")}</h2>
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={clearRecents}
                  className="interactive-link min-h-11 px-2 text-sm font-medium text-[var(--color-primary)]"
                >
                  {t("clearAll")}
                </button>
              </div>
              <ul>
                {recents.map((recent) => (
                  <li
                    key={recent}
                    className="flex min-h-12 items-center gap-3 rounded-xl px-2 hover:bg-[var(--color-bg-surface)]"
                  >
                    <Clock3 className="h-4 w-4 text-[var(--color-text-tertiary)]" aria-hidden="true" />
                    <button
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => selectSuggestion(recent)}
                      className="interactive-row min-h-11 flex-1 text-left text-sm"
                    >
                      {recent}
                    </button>
                    <button
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => removeRecent(recent)}
                      aria-label={t("removeRecent", { query: recent })}
                      className="interactive-icon-btn flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-text-tertiary)] hover:bg-[var(--color-bg-card)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h2 className="mb-3 text-base font-semibold">{t("trending")}</h2>
            <div className="flex flex-wrap gap-2">
              {trendingCategories.map((category) => (
                <button
                  type="button"
                  key={category.id}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectSuggestion(getCategoryLabel(category, locale))}
                  className="interactive-chip min-h-11 rounded-full border border-[var(--color-border)] px-4 text-sm hover:border-[var(--color-primary)]"
                >
                  {getCategoryLabel(category, locale)}
                </button>
              ))}
              {suggestions.slice(0, 5).map((city) => (
                <button
                  type="button"
                  key={city}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectSuggestion(city)}
                  className="interactive-chip min-h-11 rounded-full border border-[var(--color-border)] px-4 text-sm hover:border-[var(--color-primary)]"
                >
                  {city}
                </button>
              ))}
              <Link
                href={`/${locale}/explore`}
                onMouseDown={(event) => event.preventDefault()}
                className="interactive-chip inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--color-primary)]/10 px-4 text-sm font-medium text-[var(--color-primary)]"
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                {t("nearYou")}
              </Link>
            </div>
          </div>
        </section>
      ) : showResults ? (
        <section>
          <div role="tablist" aria-label={t("resultTabs")} className="mb-4 flex border-b border-[var(--color-border)]">
            {(["plans", "users", "categories", "cities"] as const).map((tab) => (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                key={tab}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => setActiveTab(tab)}
                className={`interactive-tab min-h-11 flex-1 border-b-2 px-2 text-xs font-semibold sm:text-sm ${
                  activeTab === tab
                    ? "border-[var(--color-primary)] text-[var(--color-text-primary)]"
                    : "border-transparent text-[var(--color-text-secondary)]"
                }`}
              >
                {t(`tabs.${tab}`)}
              </button>
            ))}
          </div>
          {isSearchLoading ? (
            <div className="py-12 text-center text-sm text-[var(--color-text-secondary)]" role="status">
              {t("loading")}
            </div>
          ) : isSearchError ? (
            <div className="py-12 text-center" role="alert">
              <p className="mb-3 text-sm text-[var(--color-text-secondary)]">{t("error")}</p>
              <button
                type="button"
                onClick={() => void refetchSearch()}
                className="interactive-btn min-h-11 rounded-full bg-[var(--color-primary)] px-5 text-sm font-semibold text-white"
              >
                {t("retry")}
              </button>
            </div>
          ) : activeTab === "plans" ? (
            currentPlans.length > 0 ? (
              <div className="grid grid-flow-dense auto-rows-[130px] grid-cols-3 gap-1.5 sm:auto-rows-[175px] sm:gap-2.5 md:grid-cols-4 lg:auto-rows-[195px] lg:grid-cols-5">
                {currentPlans.map((plan, index) => (
                  <SearchPlanTile key={plan.id} plan={plan} index={index} locale={locale} />
                ))}
              </div>
            ) : (
              <p className="py-12 text-center text-sm text-[var(--color-text-secondary)]">{t("noResults")}</p>
            )
          ) : activeTab === "users" ? (
            users.length > 0 ? (
              <ul className="divide-y divide-[var(--color-border)]">
                {users.map((user) => (
                  <li key={user.id}>
                    <Link
                      href={`/${locale}/users/${user.id}`}
                      className="interactive-row flex min-h-16 items-center gap-3 rounded-xl px-2 hover:bg-[var(--color-bg-surface)]"
                    >
                      <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full bg-[var(--color-bg-surface)]">
                        {user.avatar_url ? (
                          <Image src={user.avatar_url} alt="" fill sizes="44px" unoptimized className="object-cover" />
                        ) : (
                          <UserRound className="m-3 h-5 w-5" aria-hidden="true" />
                        )}
                      </span>
                      <span className="font-medium">{user.nom}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-12 text-center text-sm text-[var(--color-text-secondary)]">{t("noResults")}</p>
            )
          ) : activeTab === "categories" ? (
            (searchResults?.categories.length ?? 0) > 0 ? (
              <div>
                {searchResults?.categories.map((category) => (
                  <CategoryResult
                    key={category.id}
                    category={category}
                    locale={locale}
                    onSelect={selectSuggestion}
                  />
                ))}
              </div>
            ) : (
              <p className="py-12 text-center text-sm text-[var(--color-text-secondary)]">{t("noResults")}</p>
            )
          ) : availableCities.length > 0 ? (
            <ul>
              {availableCities.map((city) => (
                <li key={city}>
                  <button
                    type="button"
                    onClick={() => selectSuggestion(city)}
                    className="interactive-row flex min-h-14 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-[var(--color-bg-surface)]"
                  >
                    <MapPin className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
                    {city}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-12 text-center text-sm text-[var(--color-text-secondary)]">{t("noResults")}</p>
          )}
        </section>
      ) : (
        <section aria-label={t("explore")}>
          <h1 className="mb-4 text-lg font-semibold">{t("explore")}</h1>
          {isError ? (
            <div className="py-12 text-center" role="alert">
              <p className="mb-3 text-sm text-[var(--color-text-secondary)]">{t("error")}</p>
              <button
                type="button"
                onClick={() => void refetchFeed()}
                className="interactive-btn min-h-11 rounded-full bg-[var(--color-primary)] px-5 text-sm font-semibold text-white"
              >
                {t("retry")}
              </button>
            </div>
          ) : isLoading ? (
            <div
              className="grid grid-flow-dense auto-rows-[130px] grid-cols-3 gap-1.5 sm:auto-rows-[175px] sm:gap-2.5 md:grid-cols-4 lg:auto-rows-[195px] lg:grid-cols-5"
              aria-label={t("loading")}
              role="status"
            >
              {Array.from({ length: 12 }, (_, index) => (
                <div
                  key={index}
                  className={`animate-pulse rounded-xl bg-[var(--color-bg-surface)] ${
                    index === 0 ? "col-span-2 row-span-2" : index === 3 ? "row-span-2" : ""
                  }`}
                />
              ))}
            </div>
          ) : plans.length > 0 ? (
            <>
              <div className="grid grid-flow-dense auto-rows-[130px] grid-cols-3 gap-1.5 sm:auto-rows-[175px] sm:gap-2.5 md:grid-cols-4 lg:auto-rows-[195px] lg:grid-cols-5">
                {plans.map((plan, index) => (
                  <SearchPlanTile key={plan.id} plan={plan} index={index} locale={locale} />
                ))}
              </div>
              {hasNextPage && <div ref={loadMoreRef} className="h-12" aria-label={t("loading")} />}
              {isFetchingNextPage && (
                <p className="py-4 text-center text-sm text-[var(--color-text-secondary)]">{t("loading")}</p>
              )}
            </>
          ) : (
            <p className="py-12 text-center text-sm text-[var(--color-text-secondary)]">{t("noResults")}</p>
          )}
        </section>
      )}
    </main>
  );
}
