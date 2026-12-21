"use client";

import Link from "next/link";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useAuth } from "@clerk/nextjs";
import { formatDistanceToNow } from "date-fns";
import { fr, enUS } from "date-fns/locale";
import {
  MapPin,
  Zap,
  Bookmark,
  MessageCircle,
  Share2,
  MoreHorizontal,
  Flag,
  Copy,
  Pencil,
  Trash2,
  Volume2,
  VolumeX,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  EyeOff,
  Compass,
  Banknote,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/common/WhatsAppIcon";
import { memo, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/store/useStore";
import { useCategories, useToggleHiddenCategory } from "@/hooks/useCategories";
import { useBoostPlan, useDeletePlan, useFavoritePlan, useSharePlan } from "@/hooks/usePlans";
import { eventsApi, IS_MOCK_MODE } from "@/lib/api";
import { getOrCreateFeedSessionId } from "@/lib/feed-session";
import { getCategoryLabel, resolvePlanCategoryMeta } from "@/lib/category-meta";
import { ReportPlanDialog } from "@/components/plans/ReportPlanDialog";
import {
  buildWhatsAppUrl,
  cn,
  getCloudinaryImageUrl,
  getCloudinaryVideoPoster,
  getPlayableVideoSource,
} from "@/lib/utils";
import { releaseFeedVideoPlay, requestFeedVideoPlay } from "@/lib/video-coordinator";
import type { Plan } from "@/types";
import { notify } from "@/lib/notify";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { AnimatePresence, m } from "motion/react";
import { getPopoverMotion, spring, useMotionLevel } from "@/lib/motion";

type InstagramPlanPostProps = {
  plan: Plan;
  priority?: boolean;
  onOpenComments?: (plan: Plan) => void;
};

export const InstagramPlanPost = memo(function InstagramPlanPost({
  plan,
  priority = false,
  onOpenComments,
}: InstagramPlanPostProps) {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("plan");
  const dateLocale = locale === "fr" ? fr : enUS;
  const { isSignedIn } = useAuth();
  const motionLevel = useMotionLevel();
  const storeUser = useStore((s) => s.currentUser);
  const { data: categories = [] } = useCategories();
  const toggleHiddenCategory = useToggleHiddenCategory();
  const cat = resolvePlanCategoryMeta(plan, categories, locale);
  const categoryIdForPref = plan.category?.id || plan.categorie_id || plan.categories?.[0]?.id || "";
  const storeFavorited = useStore((s) => s.favorites.includes(plan.id));
  const boostPlan = useBoostPlan();
  const favoritePlan = useFavoritePlan();
  const sharePlan = useSharePlan();
  const deletePlan = useDeletePlan();

  const postRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastTapRef = useRef<number>(0);
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const heartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [muted, setMuted] = useState(true);
  const [slideIndex, setSlideIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const tConfirm = useTranslations("confirm");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showBoostBurst, setShowBoostBurst] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [localViewBump, setLocalViewBump] = useState(0);
  const viewTrackedRef = useRef(false);

  const activeUserId = storeUser?.id;
  const isOwner = Boolean(activeUserId && plan.user_id === activeUserId);
  const favorited = IS_MOCK_MODE ? storeFavorited : (plan.is_favorited ?? storeFavorited);
  const liked = Boolean(plan.is_boosted);
  const likeCount = plan.boosts_count ?? 0;

  const gallery =
    plan.images && plan.images.length > 0
      ? plan.images
      : plan.image_url
        ? [plan.image_url]
        : [];
  const safeSlideIndex = Math.min(slideIndex, Math.max(0, gallery.length - 1));

  const videoMedia = plan.media?.find((item) => item.type === "VIDEO");
  const optimizedVideoSrc = getPlayableVideoSource(
    videoMedia ?? { url: plan.video_url },
  );
  const currentGalleryImage =
    gallery.length > 0 ? getCloudinaryImageUrl(gallery[safeSlideIndex], 1080) : null;
  const videoPoster =
    getCloudinaryImageUrl(videoMedia?.posterUrl ?? plan.image_url, 1080) ??
    getCloudinaryVideoPoster(videoMedia?.url ?? plan.video_url) ??
    undefined;
  const avatarSrc = getCloudinaryImageUrl(plan.author?.avatar_url, 96, "fill");

  const sourceLabel =
    plan.source === "INTEREST"
      ? locale === "en"
        ? "For you"
        : "Pour vous"
      : plan.source === "FOLLOWING"
        ? locale === "en"
          ? "Following"
          : "Abonnements"
        : plan.source === "DISCOVERY"
          ? locale === "en"
            ? "Discovery"
            : "Découverte"
          : null;

  const relativeTime = formatDistanceToNow(new Date(plan.created_at), {
    addSuffix: true,
    locale: dateLocale,
  });

  useEffect(() => {
    return () => {
      if (heartTimerRef.current) clearTimeout(heartTimerRef.current);
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const container = postRef.current;
    if (!container || !isSignedIn || IS_MOCK_MODE || plan.status !== "active" || viewTrackedRef.current) {
      return;
    }

    let timer: ReturnType<typeof setTimeout> | null = null;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !viewTrackedRef.current) {
          timer = setTimeout(() => {
            if (viewTrackedRef.current) return;
            viewTrackedRef.current = true;
            const sessionId = getOrCreateFeedSessionId();
            const clientEventId =
              typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
                ? crypto.randomUUID()
                : undefined;
            setLocalViewBump(1);
            void eventsApi
              .track({
                planId: plan.id,
                type: "VIEW",
                surface: "FEED",
                sessionId,
                ...(clientEventId ? { clientEventId } : {}),
              })
              .catch(() => {
                // Ignore background analytics errors
              });
          }, 1000);
        } else if (timer) {
          clearTimeout(timer);
          timer = null;
        }
      },
      { threshold: 0.6 },
    );

    observer.observe(container);
    return () => {
      observer.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [isSignedIn, plan.id, plan.status]);

  useEffect(() => {
    const video = videoRef.current;
    const container = postRef.current;
    if (!video || !container || !optimizedVideoSrc) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          requestFeedVideoPlay(video);
        } else {
          releaseFeedVideoPlay(video);
        }
      },
      { threshold: 0.6 }
    );

    observer.observe(container);
    return () => {
      observer.disconnect();
      releaseFeedVideoPlay(video);
    };
  }, [optimizedVideoSrc]);

  const triggerLike = () => {
    if (!IS_MOCK_MODE && !isSignedIn) {
      notify.info("signInToLike");
      return;
    }
    boostPlan.mutate(plan.id);
  };

  const handleFavorite = () => {
    if (!IS_MOCK_MODE && !isSignedIn) {
      notify.info("signInToSave");
      return;
    }
    favoritePlan.mutate(plan.id);
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/${locale}/plans/${plan.id}`;
    if (isSignedIn || IS_MOCK_MODE) {
      sharePlan.mutate(plan.id);
    }
    if (navigator.share) {
      try {
        await navigator.share({
          title: plan.titre,
          text:
            locale === "en"
              ? `Check out this deal on Planoka: ${plan.titre}`
              : `Découvrez ce bon plan sur Planoka : ${plan.titre}`,
          url: shareUrl,
        });
        return;
      } catch {
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      notify.success("linkCopied");
    } catch {
      notify.error("linkCopyFailed");
    }
  };

  const handleDoubleTapLike = (e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
    setShowBoostBurst(true);
    if (heartTimerRef.current) clearTimeout(heartTimerRef.current);
    heartTimerRef.current = setTimeout(() => setShowBoostBurst(false), 750);
    if (!liked) {
      triggerLike();
    }
  };

  const handleMediaClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, a")) return;

    const now = Date.now();
    if (now - lastTapRef.current < 260) {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = 0;
      handleDoubleTapLike(e);
      return;
    }

    lastTapRef.current = now;
    singleTapTimerRef.current = setTimeout(() => {
      router.push(`/${locale}/plans/${plan.id}`);
    }, 260);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (touch) {
      touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const touch = e.changedTouches[0];
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (touch && start) {
      const dx = Math.abs(touch.clientX - start.x);
      const dy = Math.abs(touch.clientY - start.y);
      if (gallery.length > 1 && dx > 40 && dx > dy) {
        setSlideIndex((index) =>
          touch.clientX < start.x
            ? (index + 1) % gallery.length
            : (index - 1 + gallery.length) % gallery.length,
        );
        lastTapRef.current = 0;
        return;
      }
      if (dx > 12 || dy > 12) {
        lastTapRef.current = 0;
        return;
      }
    }

    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      handleDoubleTapLike(e);
      lastTapRef.current = 0;
    } else {
      lastTapRef.current = now;
    }
  };

  const handleCommentsClick = () => {
    if (onOpenComments) {
      onOpenComments(plan);
    } else {
      router.push(`/${locale}/plans/${plan.id}#comments`);
    }
  };

  return (
    <article
      ref={postRef}
      className={cn(
        "relative overflow-visible rounded-[var(--radius-card)] border-0 bg-transparent shadow-none sm:border sm:border-[var(--color-border)]",
        showMenu ? "z-30" : "z-0"
      )}
    >
      {/* ═══ POST HEADER (Instagram-style + Planoka location & category) ═══ */}
      <div className="flex items-center justify-between gap-2 px-3 py-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href={`/${locale}/users/${plan.user_id}`}
            className={cn(
              "relative h-8 w-8 shrink-0 rounded-full p-px",
              plan.is_featured
                ? "bg-gradient-to-tr from-[var(--color-primary)] via-amber-400 to-[var(--color-primary)]"
                : "bg-[var(--color-border)]"
            )}
          >
            <div className="h-full w-full overflow-hidden rounded-full bg-[var(--color-bg-card)]">
              {avatarSrc && !avatarError ? (
                <Image
                  src={avatarSrc}
                  alt={plan.author?.nom || "Auteur"}
                  width={32}
                  height={32}
                  onError={() => setAvatarError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[var(--color-primary)] text-xs font-bold text-white">
                  {plan.author?.nom?.charAt(0).toUpperCase() || "U"}
                </div>
              )}
            </div>
          </Link>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Link
                href={`/${locale}/users/${plan.user_id}`}
                className="truncate text-sm font-bold text-[var(--color-text-primary)] hover:underline"
              >
                {plan.author?.nom || "Planoker"}
              </Link>
              <span className="text-xs text-[var(--color-text-tertiary)]" aria-hidden="true">
                ·
              </span>
              <span className="shrink-0 text-xs text-[var(--color-text-tertiary)]">
                {relativeTime}
              </span>
              {plan.is_featured && (
                <span
                  title={locale === "en" ? "Featured spot" : "Bon plan vedette"}
                  className="inline-flex items-center rounded-full bg-[var(--color-primary-light)] px-2 py-0.5 text-[10px] font-bold text-[var(--color-primary)]"
                >
                  Top
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 text-xs text-[var(--color-text-tertiary)]">
              <MapPin className="h-3 w-3 shrink-0 text-[var(--color-primary)]" />
              <span className="truncate font-medium text-[var(--color-text-secondary)]">{plan.ville}</span>
              {sourceLabel && (
                <>
                  <span>·</span>
                  <span
                    aria-label={`Source: ${plan.source}`}
                    className="shrink-0 rounded-full bg-[var(--color-bg-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-text-tertiary)]"
                  >
                    {sourceLabel}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowMenu((prev) => !prev)}
              aria-label="Options du post"
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-bg-surface)] focus-visible:outline-2 focus-visible:outline-[var(--color-primary)]"
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>

            <AnimatePresence>
              {showMenu && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowMenu(false)}
                  />
                  <m.div
                    {...getPopoverMotion(motionLevel)}
                    className="absolute right-0 top-10 z-50 w-52 rounded-2xl bg-[var(--surface-floating)] p-1.5 shadow-[var(--shadow-floating)]"
                  >
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(`${window.location.origin}/${locale}/plans/${plan.id}`);
                      notify.success("linkCopied");
                      setShowMenu(false);
                    }}
                    className="interactive flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)] md:min-h-0"
                  >
                    <Copy className="h-4 w-4 text-[var(--color-text-tertiary)]" />
                    {locale === "en" ? "Copy link" : "Copier le lien"}
                  </button>

                  <Link
                    href={`/${locale}/explore?planId=${plan.id}`}
                    onClick={() => setShowMenu(false)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
                  >
                    <Compass className="h-4 w-4 text-[var(--color-primary)]" />
                    {locale === "en" ? "See on map" : "Voir sur la carte"}
                  </Link>

                  {isSignedIn && categoryIdForPref && (
                    <button
                      type="button"
                      disabled={toggleHiddenCategory.isPending}
                      onClick={() => {
                        setShowMenu(false);
                        toggleHiddenCategory.mutate(
                          { categoryId: categoryIdForPref, hidden: true },
                          {
                            onSuccess: () => {
                              notify.successMessage(
                                locale === "en"
                                  ? `Category "${cat.label}" hidden`
                                  : `Catégorie « ${cat.label} » masquée`,
                                {
                                  action: {
                                    label: locale === "en" ? "Undo" : "Annuler",
                                    onClick: () =>
                                      toggleHiddenCategory.mutate({
                                        categoryId: categoryIdForPref,
                                        hidden: false,
                                      }),
                                  },
                                }
                              );
                            },
                          }
                        );
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)] disabled:opacity-50"
                    >
                      <EyeOff className="h-4 w-4 text-[var(--color-text-tertiary)]" />
                      {locale === "en" ? "Hide this category" : "Masquer cette catégorie"}
                    </button>
                  )}

                  {isOwner ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setShowMenu(false);
                          router.push(`/${locale}/plans/${plan.id}?edit=1`);
                        }}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
                      >
                        <Pencil className="h-4 w-4 text-[var(--color-text-tertiary)]" />
                        {locale === "en" ? "Edit" : "Modifier"}
                      </button>
                      <button
                        type="button"
                        disabled={deletePlan.isPending}
                        aria-busy={deletePlan.isPending || undefined}
                        onClick={() => {
                          setShowMenu(false);
                          setShowDeleteConfirm(true);
                        }}
                        className="interactive flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-red-500 hover:bg-red-500/10 md:min-h-0"
                      >
                        {deletePlan.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                        {locale === "en" ? "Delete" : "Supprimer"}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMenu(false);
                        if (!IS_MOCK_MODE && !isSignedIn) {
                          notify.info("signInToReport");
                          return;
                        }
                        setShowReport(true);
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-red-500 hover:bg-red-500/10"
                    >
                      <Flag className="h-4 w-4" />
                      {locale === "en" ? "Report" : "Signaler"}
                    </button>
                  )}
                  </m.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* ═══ MEDIA STAGE (full-bleed Instagram ratio, smooth slide transition, click -> detail) ═══ */}
      <div
        data-protect-media="true"
        onContextMenu={(e) => e.preventDefault()}
        onClick={handleMediaClick}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative w-full cursor-pointer overflow-hidden rounded-[var(--radius-media)] bg-[var(--color-bg-surface)] select-none"
        style={{ aspectRatio: "4 / 5", maxHeight: "680px" }}
      >
        {optimizedVideoSrc ? (
          <>
            <video
              ref={videoRef}
              src={optimizedVideoSrc}
              poster={videoPoster}
              muted={muted}
              loop
              playsInline
              controlsList="nodownload"
              disablePictureInPicture
              onContextMenu={(e) => e.preventDefault()}
              preload="none"
              className="h-full w-full object-cover object-center"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMuted((m) => !m);
              }}
              aria-label={muted ? t("unmute") : t("mute")}
              className="absolute right-3 bottom-3 z-20 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-md"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </>
        ) : gallery.length > 0 ? (
          <>
            <div
              className="flex h-full w-full transition-transform duration-300 ease-out"
              style={{ transform: `translateX(-${safeSlideIndex * 100}%)` }}
            >
              {gallery.map((imgUrl, idx) => {
                const optimized = getCloudinaryImageUrl(imgUrl, 1080);
                return (
                  <div key={`${imgUrl}-${idx}`} className="relative h-full w-full shrink-0">
                    {optimized && (
                      <Image
                        src={optimized}
                        alt={`${plan.titre} (${idx + 1}/${gallery.length})`}
                        fill
                        priority={priority && idx === 0}
                        draggable={false}
                        className="pointer-events-none select-none object-cover object-center"
                        sizes="(max-width: 640px) 100vw, 600px"
                      />
                    )}
                  </div>
                );
              })}
            </div>
            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSlideIndex((i) => (i - 1 + gallery.length) % gallery.length);
                  }}
                  aria-label={t("previousImage")}
                  className="absolute top-1/2 left-2.5 z-20 hidden h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md md:flex"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSlideIndex((i) => (i + 1) % gallery.length);
                  }}
                  aria-label={t("nextImage")}
                  className="absolute top-1/2 right-2.5 z-20 hidden h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md md:flex"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>

                {/* Instagram dots */}
                <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 backdrop-blur-sm">
                  {gallery.map((_, idx) => (
                    <span
                      key={idx}
                      className={cn(
                        "h-1.5 rounded-full transition-all",
                        idx === safeSlideIndex ? "w-4 bg-[var(--color-primary)]" : "w-1.5 bg-white/60"
                      )}
                    />
                  ))}
                </div>
                <span className="pointer-events-none absolute top-3 right-3 z-20 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium text-white">
                  {safeSlideIndex + 1}/{gallery.length}
                </span>
              </>
            )}
          </>
        ) : (
          <div
            className="relative z-10 flex h-full w-full items-center justify-center p-6 text-center"
            style={{ backgroundColor: `${cat.color}18` }}
          >
            <p className="text-lg font-bold text-[var(--color-text-primary)]">{plan.titre}</p>
          </div>
        )}

        {showBoostBurst && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
            <Zap className="h-20 w-20 animate-ping fill-[var(--color-primary)] text-[var(--color-primary)] drop-shadow-xl" />
          </div>
        )}
      </div>

      <div className="px-3 pt-2 pb-3 sm:px-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <m.button
              type="button"
              onClick={triggerLike}
              aria-label={t("boost")}
              whileTap={motionLevel === "off" ? undefined : { scale: 1.25 }}
              transition={spring.soft}
              className="group flex h-10 cursor-pointer items-center gap-1.5 transition-transform"
            >
              <Zap
                className={cn(
                  "h-5 w-5 transition-colors",
                  liked
                    ? "fill-[var(--color-primary)] text-[var(--color-primary)]"
                    : "text-[var(--color-text-primary)] group-hover:text-[var(--color-primary)]"
                )}
              />
              <span className="text-xs font-semibold tabular-nums text-[var(--color-text-secondary)]">
                {likeCount}
              </span>
            </m.button>

            <span
              className="flex h-10 items-center gap-1.5 text-xs font-semibold tabular-nums text-[var(--color-text-secondary)]"
              aria-label={locale === "en" ? `${(plan.views_count ?? 0) + localViewBump} views` : `${(plan.views_count ?? 0) + localViewBump} vues`}
            >
              <Eye className="h-5 w-5 text-[var(--color-text-primary)]" aria-hidden="true" />
              {(plan.views_count ?? 0) + localViewBump}
            </span>

            <button
              type="button"
              onClick={handleCommentsClick}
              aria-label={t("comment")}
              className="group flex h-10 cursor-pointer items-center gap-1.5"
            >
              <MessageCircle className="h-5 w-5 text-[var(--color-text-primary)] transition-colors group-hover:text-[var(--color-primary)]" aria-hidden="true" />
              <span className="text-xs font-semibold tabular-nums text-[var(--color-text-secondary)]">
                {plan.comments_count ?? 0}
              </span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              aria-label={t("share")}
              className="group flex h-10 cursor-pointer items-center gap-1.5"
            >
              <Share2 className="h-5 w-5 text-[var(--color-text-primary)] transition-colors group-hover:text-[var(--color-primary)]" aria-hidden="true" />
              <span className="text-xs font-semibold tabular-nums text-[var(--color-text-secondary)]">
                {plan.shares_count ?? 0}
              </span>
            </button>
          </div>

          <m.button
            type="button"
            onClick={handleFavorite}
            aria-label={favorited ? t("favorited") : t("favorite")}
            whileTap={motionLevel === "off" ? undefined : { scale: 1.25 }}
            transition={spring.soft}
            className="flex h-10 cursor-pointer items-center gap-1.5 px-1"
          >
            <Bookmark
              className={cn(
                "h-5 w-5 transition-colors",
                favorited
                  ? "fill-[var(--color-primary)] text-[var(--color-primary)]"
                  : "text-[var(--color-text-primary)] hover:text-[var(--color-primary)]"
              )}
            />
            <span className="text-xs font-semibold tabular-nums text-[var(--color-text-secondary)]">
              {plan.favorites_count ?? 0}
            </span>
          </m.button>
        </div>

        <div className="space-y-1.5">
          <p className="text-sm leading-relaxed text-[var(--color-text-secondary)] break-words [overflow-wrap:anywhere]">
            <Link href={`/${locale}/users/${plan.user_id}`} className="font-semibold text-[var(--color-text-primary)]">
              {plan.author?.nom || t("authorFallback")}
            </Link>{" "}
            <Link href={`/${locale}/plans/${plan.id}`} className="font-semibold text-[var(--color-text-primary)]">
              {plan.titre}
            </Link>
            {plan.description && (
              <>
                {" "}
                {!expanded && plan.description.length > 110
                  ? `${plan.description.slice(0, 110).trimEnd()}…`
                  : plan.description}
                {plan.description.length > 110 && (
                  <button
                    type="button"
                    onClick={() => setExpanded((previous) => !previous)}
                    className="ml-1.5 inline min-h-11 cursor-pointer font-semibold text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]"
                  >
                    {expanded ? t("less") : t("more")}
                  </button>
                )}
              </>
            )}
          </p>

          {(() => {
            const cats = plan.categories?.length
              ? plan.categories
              : plan.category
                ? [plan.category]
                : [];
            if (cats.length === 0 && !plan.budget && !buildWhatsAppUrl(plan.whatsapp)) return null;
            const waUrl = buildWhatsAppUrl(plan.whatsapp);
            return (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 pt-1">
                {cats.map((c) => {
                  const label = getCategoryLabel(c, locale).replace(/\s+/g, "");
                  return (
                    <Link
                      key={c.id}
                      href={`/${locale}/search?q=${encodeURIComponent(getCategoryLabel(c, locale))}`}
                      className="text-xs font-medium text-[var(--color-primary)] hover:underline"
                    >
                      #{label}
                    </Link>
                  );
                })}
                {plan.budget && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-bg-surface)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-text-primary)]">
                    <Banknote className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                    {plan.budget}
                  </span>
                )}
                {waUrl && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-600 transition-colors hover:bg-emerald-500/25 dark:text-emerald-400"
                  >
                    <WhatsAppIcon className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>
                )}
              </div>
            );
          })()}
        </div>

        {plan.comments_count > 0 && (
          <button
            type="button"
            onClick={handleCommentsClick}
            className="mt-1 flex min-h-11 items-center text-xs text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)]"
          >
            {t("viewCommentsCount", { count: plan.comments_count })}
          </button>
        )}

      </div>

      {showReport && (
        <ReportPlanDialog planId={plan.id} open={showReport} onOpenChange={setShowReport} />
      )}
      {showDeleteConfirm && (
        <ConfirmDialog
          open={showDeleteConfirm}
          onOpenChange={setShowDeleteConfirm}
          title={tConfirm("deletePlanTitle")}
          description={tConfirm("deletePlanDescription")}
          confirmLabel={tConfirm("deletePlanAction")}
          loading={deletePlan.isPending}
          onConfirm={async () => {
            await deletePlan.mutateAsync(plan.id);
            setShowDeleteConfirm(false);
          }}
        />
      )}
    </article>
  );
});
