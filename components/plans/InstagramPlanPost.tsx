"use client";

import Link from "next/link";
import Image from "next/image";
import { useLocale } from "next-intl";
import { useAuth } from "@clerk/nextjs";
import { formatDistanceToNow } from "date-fns";
import { fr, enUS } from "date-fns/locale";
import {
  MapPin,
  Heart,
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
  Sparkles,
  ArrowUpRight,
  Compass,
  Loader2,
  EyeOff,
} from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/store/useStore";
import { useCategories, useToggleHiddenCategory } from "@/hooks/useCategories";
import { useBoostPlan, useDeletePlan, useFavoritePlan, useSharePlan } from "@/hooks/usePlans";
import { IS_MOCK_MODE } from "@/lib/api";
import { resolvePlanCategoryMeta } from "@/lib/category-meta";
import { ReportPlanDialog } from "@/components/plans/ReportPlanDialog";
import {
  cn,
  getCloudinaryImageUrl,
  getCloudinaryVideoPoster,
  getCloudinaryVideoUrl,
} from "@/lib/utils";
import { releaseFeedVideoPlay, requestFeedVideoPlay } from "@/lib/video-coordinator";
import type { Plan } from "@/types";
import { toast } from "sonner";
import { m } from "motion/react";
import { spring, useMotionLevel } from "@/lib/motion";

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
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const heartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [muted, setMuted] = useState(true);
  const [slideIndex, setSlideIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showHeartBurst, setShowHeartBurst] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [mediaAspect, setMediaAspect] = useState<number | null>(null);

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

  const optimizedVideoSrc = getCloudinaryVideoUrl(plan.video_url);
  const currentGalleryImage =
    gallery.length > 0 ? getCloudinaryImageUrl(gallery[safeSlideIndex], 1080) : null;
  const videoPoster =
    getCloudinaryImageUrl(plan.image_url, 1080) ??
    getCloudinaryVideoPoster(plan.video_url) ??
    "/images/mascotte-introuvable.png";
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
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    const container = postRef.current;
    if (!video || !container || !plan.video_url) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          requestFeedVideoPlay(video);
        } else {
          releaseFeedVideoPlay(video);
        }
      },
      { threshold: 0.65 }
    );

    observer.observe(container);
    return () => {
      observer.disconnect();
      releaseFeedVideoPlay(video);
    };
  }, [plan.video_url]);

  const triggerLike = () => {
    if (!IS_MOCK_MODE && !isSignedIn) {
      toast.info(locale === "en" ? "Sign in to like this plan." : "Connectez-vous pour aimer ce plan.");
      return;
    }
    boostPlan.mutate(plan.id);
  };

  const handleFavorite = () => {
    if (!IS_MOCK_MODE && !isSignedIn) {
      toast.info(locale === "en" ? "Sign in to save this plan." : "Connectez-vous pour sauvegarder ce plan.");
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
          text: `Découvrez ce bon plan sur Planoka : ${plan.titre}`,
          url: shareUrl,
        });
        return;
      } catch {
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success(locale === "en" ? "Link copied!" : "Lien copié dans le presse-papier !");
    } catch {
      toast.error(locale === "en" ? "Unable to copy link" : "Impossible de copier le lien");
    }
  };

  const handleDoubleTapLike = (e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
    setShowHeartBurst(true);
    if (heartTimerRef.current) clearTimeout(heartTimerRef.current);
    heartTimerRef.current = setTimeout(() => setShowHeartBurst(false), 750);
    if (!liked) {
      triggerLike();
    }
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
        "relative overflow-visible rounded-[28px] border border-[var(--color-border)] bg-[var(--color-bg-card)] shadow-md transition-shadow hover:shadow-lg",
        showMenu ? "z-30" : "z-0"
      )}
    >
      {/* ═══ POST HEADER (Instagram-style + Planoka location & category) ═══ */}
      <div className="flex items-center justify-between gap-3 px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href={`/${locale}/users/${plan.user_id}`}
            className={cn(
              "relative h-10 w-10 shrink-0 rounded-full p-[2px] transition-transform active:scale-95",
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
                  width={40}
                  height={40}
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
              {plan.is_featured && (
                <span
                  title={locale === "en" ? "Featured spot" : "Bon plan vedette"}
                  className="inline-flex items-center gap-0.5 rounded-full bg-[var(--color-primary-light)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--color-primary)]"
                >
                  <Sparkles className="h-2.5 w-2.5" />
                  Top
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[var(--color-text-tertiary)]">
              <MapPin className="h-3 w-3 shrink-0 text-[var(--color-primary)]" />
              <span className="truncate font-medium text-[var(--color-text-secondary)]">{plan.ville}</span>
              <span>·</span>
              <span className="shrink-0">{relativeTime}</span>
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
          <span
            className="hidden rounded-full px-2.5 py-1 text-[11px] font-bold text-white sm:inline-flex"
            style={{ backgroundColor: cat.color }}
          >
            {cat.label}
          </span>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowMenu((prev) => !prev)}
              aria-label="Options du post"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-bg-surface)] active:scale-90"
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>

            {showMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowMenu(false)}
                />
                <div className="absolute right-0 top-10 z-50 w-52 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-1.5 shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(`${window.location.origin}/${locale}/plans/${plan.id}`);
                      toast.success(locale === "en" ? "Link copied" : "Lien copié");
                      setShowMenu(false);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
                  >
                    <Copy className="h-4 w-4 text-[var(--color-text-tertiary)]" />
                    {locale === "en" ? "Copy link" : "Copier le lien"}
                  </button>

                  <Link
                    href={`/${locale}/search?planId=${plan.id}`}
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
                              toast.success(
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
                        onClick={() => {
                          setShowMenu(false);
                          deletePlan.mutate(plan.id);
                        }}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-red-500 hover:bg-red-500/10 disabled:opacity-50"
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
                          toast.info(
                            locale === "en"
                              ? "Sign in to report this plan."
                              : "Connectez-vous pour signaler un plan."
                          );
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
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ═══ MEDIA STAGE (full-bleed Instagram ratio, object-cover, zero stretch) ═══ */}
      <div
        onDoubleClick={handleDoubleTapLike}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative w-full overflow-hidden bg-[var(--color-bg-surface)] select-none"
        style={{ aspectRatio: mediaAspect ?? 0.78, maxHeight: "680px" }}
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
              preload="none"
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                if (v.videoWidth > 0 && v.videoHeight > 0) {
                  setMediaAspect(Math.min(0.82, Math.max(0.72, v.videoWidth / v.videoHeight)));
                }
              }}
              className="h-full w-full object-cover object-center"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMuted((m) => !m);
              }}
              aria-label={muted ? "Activer le son" : "Couper le son"}
              className="absolute right-3 bottom-3 z-20 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-md transition-transform hover:scale-105 active:scale-90"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </>
        ) : currentGalleryImage ? (
          <>
            <Image
              src={currentGalleryImage}
              alt={plan.titre}
              fill
              priority={priority}
              onLoad={(e) => {
                const img = e.currentTarget;
                if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                  setMediaAspect(Math.min(0.82, Math.max(0.72, img.naturalWidth / img.naturalHeight)));
                }
              }}
              className="object-cover object-center"
              sizes="(max-width: 640px) 100vw, 600px"
            />
            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSlideIndex((i) => (i - 1 + gallery.length) % gallery.length);
                  }}
                  aria-label="Image précédente"
                  className="absolute top-1/2 left-2.5 z-20 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition-transform hover:scale-105 active:scale-90"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSlideIndex((i) => (i + 1) % gallery.length);
                  }}
                  aria-label="Image suivante"
                  className="absolute top-1/2 right-2.5 z-20 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition-transform hover:scale-105 active:scale-90"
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

        {/* Mobile category pill */}
        <span
          className="pointer-events-none absolute top-3 left-3 z-20 rounded-full px-2.5 py-1 text-[11px] font-bold text-white shadow-md sm:hidden"
          style={{ backgroundColor: `${cat.color}E6` }}
        >
          {cat.label}
        </span>

        {/* Double-tap heart burst */}
        {showHeartBurst && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
            <Heart className="h-24 w-24 animate-ping fill-red-500 text-red-500 drop-shadow-2xl" />
          </div>
        )}
      </div>

      {/* ═══ ACTION BAR + CAPTION + PLANOKA QUICK LINKS ═══ */}
      <div className="px-4 pt-3 pb-4">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <m.button
              type="button"
              onClick={triggerLike}
              aria-label="J'aime"
              whileTap={motionLevel === "off" ? undefined : { scale: 1.25 }}
              transition={spring.soft}
              className="group flex cursor-pointer items-center gap-1.5 transition-transform active:scale-75"
            >
              <Heart
                className={cn(
                  "h-6 w-6 transition-colors",
                  liked
                    ? "fill-red-500 text-red-500"
                    : "text-[var(--color-text-primary)] group-hover:text-red-500"
                )}
              />
              {likeCount > 0 && (
                <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                  {likeCount}
                </span>
              )}
            </m.button>

            <button
              type="button"
              onClick={handleCommentsClick}
              aria-label="Commentaires"
              className="group flex cursor-pointer items-center gap-1.5 transition-transform active:scale-90"
            >
              <MessageCircle className="h-6 w-6 text-[var(--color-text-primary)] transition-colors group-hover:text-[var(--color-primary)]" />
              {plan.comments_count > 0 && (
                <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                  {plan.comments_count}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleShare}
              aria-label="Partager"
              className="group flex cursor-pointer items-center gap-1.5 transition-transform active:scale-90"
            >
              <Share2 className="h-5 w-5 text-[var(--color-text-primary)] transition-colors group-hover:text-[var(--color-primary)]" />
              {plan.shares_count > 0 && (
                <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                  {plan.shares_count}
                </span>
              )}
            </button>
          </div>

          <m.button
            type="button"
            onClick={handleFavorite}
            aria-label={favorited ? "Retirer des favoris" : "Sauvegarder"}
            whileTap={motionLevel === "off" ? undefined : { scale: 1.25 }}
            transition={spring.soft}
            className="cursor-pointer transition-transform active:scale-75"
          >
            <Bookmark
              className={cn(
                "h-6 w-6 transition-colors",
                favorited
                  ? "fill-[var(--color-primary)] text-[var(--color-primary)]"
                  : "text-[var(--color-text-primary)] hover:text-[var(--color-primary)]"
              )}
            />
          </m.button>
        </div>

        {/* Title & expandable description */}
        <div className="space-y-1">
          <Link
            href={`/${locale}/plans/${plan.id}`}
            className="block text-[15px] font-bold leading-snug text-[var(--color-text-primary)] hover:text-[var(--color-primary)]"
          >
            {plan.titre}
          </Link>

          {plan.description && (
            <p className="text-sm leading-relaxed text-[var(--color-text-secondary)] break-words [overflow-wrap:anywhere]">
              {!expanded && plan.description.length > 110
                ? `${plan.description.slice(0, 110).trimEnd()}…`
                : plan.description}
              {plan.description.length > 110 && (
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  className="ml-1.5 inline cursor-pointer font-semibold text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]"
                >
                  {expanded
                    ? locale === "en"
                      ? "less"
                      : "moins"
                    : locale === "en"
                      ? "more"
                      : "plus"}
                </button>
              )}
            </p>
          )}
        </div>

        {/* Planoka signature action strip */}
        <div className="mt-3 flex items-center justify-start gap-2 border-t border-[var(--color-border)]/70 pt-3">
          <Link
            href={`/${locale}/search?planId=${plan.id}`}
            className="inline-flex items-center gap-1 rounded-full bg-[var(--color-bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-primary-light)] hover:text-[var(--color-primary)]"
          >
            <MapPin className="h-3 w-3 text-[var(--color-primary)]" />
            {locale === "en" ? "Map" : "Carte"}
          </Link>
          <Link
            href={`/${locale}/plans/${plan.id}`}
            className="inline-flex items-center gap-1 rounded-full bg-[var(--color-primary-light)] px-3 py-1 text-xs font-bold text-[var(--color-primary)] transition-transform hover:brightness-95 active:scale-95"
          >
            {locale === "en" ? "View plan" : "Voir le plan"}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {showReport && (
        <ReportPlanDialog planId={plan.id} open={showReport} onOpenChange={setShowReport} />
      )}
    </article>
  );
});
