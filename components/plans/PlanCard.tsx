"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { notify } from "@/lib/notify";
import { requestPushSoftPrompt } from "@/components/notifications/PushSoftPromptSheet";
import { useSafeAuth } from "@/components/providers/ClerkBridge";
import { AnimatePresence, m } from "motion/react";
import { getPopoverMotion, useMotionLevel } from "@/lib/motion";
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
  Video as VideoIcon,
  Images,
  Loader2,
  Eye,
  Banknote,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/common/WhatsAppIcon";
import { memo, useEffect, useRef, useState } from "react";
import { useStore } from "@/store/useStore";
import { useCategories } from "@/hooks/useCategories";
import { useBoostPlan, useDeletePlan, useFavoritePlan, useSharePlan } from "@/hooks/usePlans";
import { IS_MOCK_MODE } from "@/lib/api";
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

type PlanCardProps = {
  plan: Plan;
};

export const PlanCard = memo(function PlanCard({ plan }: PlanCardProps) {
  const router = useRouter();
  const locale = useLocale();
  const tConfirm = useTranslations("confirm");
  const { isSignedIn } = useSafeAuth();
  const motionLevel = useMotionLevel();
  const storeUser = useStore((s) => s.currentUser);
  const { data: categories = [] } = useCategories();
  const cat = resolvePlanCategoryMeta(plan, categories, locale);
  const storeFavorited = useStore((s) => s.favorites.includes(plan.id));
  const boostPlan = useBoostPlan();
  const favoritePlan = useFavoritePlan();
  const sharePlan = useSharePlan();
  const deletePlan = useDeletePlan();

  const cardRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastTapRef = useRef<number>(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const heartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [muted, setMuted] = useState(true);
  const [showMenu, setShowMenu] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showHeartBurst, setShowHeartBurst] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const activeUserId = storeUser?.id;
  const isOwner = Boolean(activeUserId && plan.user_id === activeUserId);
  const favorited = IS_MOCK_MODE ? storeFavorited : (plan.is_favorited ?? storeFavorited);
  const liked = Boolean(plan.is_boosted);
  const likeCount = plan.boosts_count ?? 0;
  const imagesCount = plan.images?.length ?? (plan.image_url ? 1 : 0);

  useEffect(() => {
    return () => {
      if (heartTimerRef.current) clearTimeout(heartTimerRef.current);
    };
  }, []);

  const videoMedia = plan.media?.find((item) => item.type === "VIDEO");
  const hasVideo = Boolean(videoMedia?.url || plan.video_url);
  useEffect(() => {
    const video = videoRef.current;
    const container = cardRef.current;
    if (!video || !container || !hasVideo) return;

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
  }, [hasVideo]);

  const handleFavorite = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!IS_MOCK_MODE && !isSignedIn) {
      notify.info("signInToSave");
      return;
    }
    favoritePlan.mutate(plan.id);
  };

  const triggerLike = () => {
    if (!IS_MOCK_MODE && !isSignedIn) {
      notify.info("signInToBoost");
      return;
    }
    boostPlan.mutate(plan.id);
    requestPushSoftPrompt();
  };

  const handleLikeClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    triggerLike();
  };

  const handleCommentClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    router.push(`/${locale}/plans/${plan.id}#comments`);
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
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
    e.preventDefault();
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
    // Ignorer si l'utilisateur a glissé / scrollé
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

  const optimizedVideoSrc = getPlayableVideoSource(videoMedia ?? { url: plan.video_url });
  const optimizedImageSrc = getCloudinaryImageUrl(videoMedia?.posterUrl ?? plan.image_url, 720);
  const videoPoster =
    optimizedImageSrc ??
    getCloudinaryVideoPoster(videoMedia?.url ?? plan.video_url) ??
    undefined;
  const avatarSrc = getCloudinaryImageUrl(plan.author?.avatar_url, 80, "fill");

  return (
    <div
      ref={cardRef}
      role="article"
      className={cn("relative w-full", showMenu ? "z-40" : "z-0")}
    >
      <div
        onDoubleClick={handleDoubleTapLike}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="interactive-card group relative flex w-full bg-[var(--color-bg-card)] h-[calc(100svh-210px)] min-h-[440px] max-h-[580px] rounded-[28px] shadow-xl md:h-[340px] md:min-h-0 md:max-h-none md:rounded-2xl md:shadow-sm"
      >
        {/* Inner clipped media frame (laisse le dropdown menu déborder librement) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[28px] md:rounded-2xl">
          <m.div
            layoutId={motionLevel === "off" ? undefined : `plan-media-${plan.id}`}
            className="absolute inset-0"
          >
            {optimizedVideoSrc ? (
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
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : optimizedImageSrc ? (
              <Image
                src={optimizedImageSrc}
                alt={plan.titre}
                fill
                draggable={false}
                className="pointer-events-none object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 25vw"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-[var(--color-primary-light)] to-[var(--color-bg-surface)]" />
            )}
          </m.div>

          {/* Gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 via-[40%] to-transparent md:from-black/65" />
        </div>

        {/* Navigation Link couvrant la carte (sous les boutons d'action) */}
        <Link
          href={`/${locale}/plans/${plan.id}`}
          aria-label={plan.titre}
          className="absolute inset-0 z-10 rounded-[28px] md:rounded-2xl"
        />

        {/* Double-tap boost burst */}
        {showHeartBurst && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
            <Zap className="h-20 w-20 animate-ping fill-[var(--color-primary)] text-[var(--color-primary)] drop-shadow-2xl" />
          </div>
        )}

        {/* ═══ TOP SECTION ═══ */}
        <div className={cn("pointer-events-none absolute top-0 left-0 right-0 p-4 sm:p-5", showMenu ? "z-30" : "z-20")}>
          <div className="flex items-start justify-between">
            {/* Indicateurs média (sans pill catégorie en haut) */}
            <div className="pointer-events-auto flex items-center gap-1.5">
              {plan.video_url && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setMuted((m) => !m);
                  }}
                  aria-label={muted ? "Activer le son" : "Couper le son"}
                  className="interactive inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/65 text-white shadow-md md:h-8 md:w-8"
                >
                  {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                </button>
              )}
              {!plan.video_url && imagesCount > 1 && (
                <span className="inline-flex h-7 items-center gap-1 rounded-full bg-black/65 px-2 text-[11px] font-semibold text-white shadow-md">
                  <Images className="h-3 w-3" />
                  {imagesCount}
                </span>
              )}
              {plan.video_url && (
                <span className="sr-only">
                  <VideoIcon />
                </span>
              )}
            </div>

            {/* Boutons d'action - Top Right */}
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={handleFavorite}
                aria-pressed={favorited}
                aria-busy={favoritePlan.isPending || undefined}
                disabled={favoritePlan.isPending}
                className="interactive flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-bg-card)]/90 shadow-lg backdrop-blur-sm md:h-10 md:w-10"
                aria-label={favorited ? "Retirer des favoris" : "Sauvegarder ce plan"}
              >
                <Bookmark
                  className={`h-5 w-5 transition-colors ${
                    favorited ? "fill-[var(--color-primary)] text-[var(--color-primary)]" : "text-[var(--color-text-primary)]"
                  }`}
                />
              </button>

              <div className="relative">
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={showMenu}
                  className="interactive flex h-11 w-11 items-center justify-center rounded-full bg-black/65 text-white hover:bg-black/80 md:h-10 md:w-10"
                  aria-label="Plus d'options"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowMenu((prev) => !prev);
                  }}
                >
                  <MoreHorizontal className="h-5 w-5" />
                </button>

                <AnimatePresence>
                  {showMenu && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setShowMenu(false);
                        }}
                      />
                      <m.div
                        {...getPopoverMotion(motionLevel)}
                        className="absolute right-0 top-12 z-50 w-48 rounded-2xl bg-neutral-900 p-2 shadow-[var(--shadow-floating)]"
                      >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          navigator.clipboard.writeText(
                            `${window.location.origin}/${locale}/plans/${plan.id}`
                          );
                          notify.success("linkCopied");
                          setShowMenu(false);
                        }}
                        className="interactive flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white hover:bg-white/10 md:min-h-0"
                      >
                        <Copy className="h-4 w-4" /> Copier le lien
                      </button>

                      {isOwner ? (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setShowMenu(false);
                              router.push(`/${locale}/plans/${plan.id}?edit=1`);
                            }}
                            className="interactive flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white hover:bg-white/10 md:min-h-0"
                          >
                            <Pencil className="h-4 w-4" /> Modifier
                          </button>
                          <button
                            type="button"
                            disabled={deletePlan.isPending}
                            aria-busy={deletePlan.isPending || undefined}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setShowMenu(false);
                              setShowDeleteConfirm(true);
                            }}
                            className="interactive flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-400 hover:bg-white/10 md:min-h-0"
                          >
                            {deletePlan.isPending ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}{" "}
                            Supprimer
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setShowMenu(false);
                            if (!IS_MOCK_MODE && !isSignedIn) {
                              notify.info("signInToReport");
                              return;
                            }
                            setShowReport(true);
                          }}
                          className="interactive flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-400 hover:bg-white/10 md:min-h-0"
                        >
                          <Flag className="h-4 w-4" /> Signaler
                        </button>
                      )}
                      </m.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>

        {/* ═══ BOTTOM INFO SECTION ═══ */}
        <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-20 p-4 pb-5 sm:p-5 sm:pb-6">
          {/* Auteur */}
          <div className="mb-2 flex items-center gap-2">
            <div className="h-7 w-7 overflow-hidden rounded-full bg-[var(--color-bg-surface)]">
              {avatarSrc && !avatarError ? (
                <Image
                  src={avatarSrc}
                  alt={plan.author?.nom || "Auteur"}
                  width={28}
                  height={28}
                  onError={() => setAvatarError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[var(--color-primary)] text-xs font-bold text-white">
                  {plan.author?.nom?.charAt(0) || "U"}
                </div>
              )}
            </div>
            <span className="text-sm font-semibold text-white drop-shadow-md">
              {plan.author?.nom || "Utilisateur"}
            </span>
          </div>

          {/* Titre */}
          <h3 className="mb-1 line-clamp-2 text-xl font-bold leading-tight text-white drop-shadow-lg sm:text-2xl">
            {plan.titre}
          </h3>

          {/* Ville */}
          <div className="mb-2 flex items-center gap-1.5 text-sm text-white/90">
            <MapPin className="h-4 w-4" />
            <span>{plan.ville}</span>
          </div>

          {/* Catégories en #hashtags */}
          {(() => {
            const cats = plan.categories?.length
              ? plan.categories
              : plan.category
                ? [plan.category]
                : [];
            if (cats.length === 0) return null;
            return (
              <div className="pointer-events-auto mb-3 flex flex-wrap items-center gap-x-2 gap-y-1">
                {cats.map((c) => (
                  <span key={c.id} className="text-xs font-medium text-white/85">
                    #{getCategoryLabel(c, locale).replace(/\s+/g, "")}
                  </span>
                ))}
                {plan.budget && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-white">
                    <Banknote className="h-3 w-3 text-emerald-300" />
                    {plan.budget}
                  </span>
                )}
                {buildWhatsAppUrl(plan.whatsapp) && (
                  <a
                    href={buildWhatsAppUrl(plan.whatsapp)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    aria-label="Contacter sur WhatsApp"
                    className="interactive inline-flex min-h-11 items-center gap-1 rounded-full bg-emerald-500/85 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 md:min-h-0 md:px-2 md:py-0.5"
                  >
                    <WhatsAppIcon className="h-3 w-3" />
                    WhatsApp
                  </a>
                )}
              </div>
            );
          })()}

          {/* ═══ STATS ROW : Boost · Commentaires · Vues · Partage · Enregistrements ═══ */}
          <div className="pointer-events-auto flex items-center justify-between gap-1 border-t border-white/20 pt-3 text-xs">
            <button
              type="button"
              onClick={handleLikeClick}
              aria-pressed={liked}
              aria-busy={boostPlan.isPending || undefined}
              disabled={boostPlan.isPending}
              className={`interactive flex min-h-11 items-center gap-1 rounded-full px-3 py-1 font-semibold md:min-h-0 md:px-2.5 ${
                liked
                  ? "bg-[var(--color-primary)] text-white"
                  : "bg-black/45 text-white hover:bg-black/60"
              }`}
              aria-label={locale === "en" ? "Boost" : "Booster"}
            >
              <Zap className={`h-4 w-4 ${liked ? "fill-white" : ""}`} />
              <span className="tabular-nums">{likeCount}</span>
            </button>

            <span
              className="flex items-center gap-1 px-1.5 py-1 font-medium text-white/90"
              aria-label={locale === "en" ? `${plan.views_count ?? 0} views` : `${plan.views_count ?? 0} vues`}
            >
              <Eye className="h-4 w-4" />
              <span className="tabular-nums">{plan.views_count ?? 0}</span>
            </span>

            <button
              type="button"
              onClick={handleCommentClick}
              className="interactive flex min-h-11 items-center gap-1 rounded-full px-2.5 py-1 font-medium text-white/90 hover:bg-white/20 hover:text-white md:min-h-0 md:px-2"
              aria-label={`Voir les ${plan.comments_count} commentaires`}
            >
              <MessageCircle className="h-4 w-4" />
              <span className="tabular-nums">{plan.comments_count}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="interactive flex min-h-11 items-center gap-1 rounded-full px-2.5 py-1 font-medium text-white/90 hover:bg-white/20 hover:text-white md:min-h-0 md:px-2"
              aria-label="Partager ce plan"
            >
              <Share2 className="h-4 w-4" />
              <span className="tabular-nums">{plan.shares_count}</span>
            </button>

            <button
              type="button"
              onClick={handleFavorite}
              aria-pressed={favorited}
              aria-busy={favoritePlan.isPending || undefined}
              disabled={favoritePlan.isPending}
              className="interactive flex min-h-11 items-center gap-1 rounded-full px-2.5 py-1 font-medium text-white/90 hover:bg-white/20 hover:text-white md:min-h-0 md:px-2"
              aria-label={favorited ? "Retirer des favoris" : "Sauvegarder ce plan"}
            >
              <Bookmark className={`h-4 w-4 ${favorited ? "fill-[var(--color-primary)] text-[var(--color-primary)]" : ""}`} />
              <span className="tabular-nums">{plan.favorites_count ?? 0}</span>
            </button>
          </div>
        </div>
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
    </div>
  );
});
