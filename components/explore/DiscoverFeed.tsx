"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useAuth } from "@clerk/nextjs";
import { motion, AnimatePresence } from "motion/react";
import {
  Heart,
  Bookmark,
  MessageCircle,
  Share2,
  MapPin,
  ChevronUp,
  ArrowLeft,
  Compass,
  Volume2,
  VolumeX,
  Play,
} from "lucide-react";
import { toast } from "sonner";
import {
  cn,
  getCloudinaryImageUrl,
  getCloudinaryVideoPoster,
  getCloudinaryVideoUrl,
} from "@/lib/utils";
import { IS_MOCK_MODE } from "@/lib/api";
import { useCategories } from "@/hooks/useCategories";
import { useBoostPlan, useFavoritePlan, useSharePlan } from "@/hooks/usePlans";
import { resolvePlanCategoryMeta } from "@/lib/category-meta";
import { useStore } from "@/store/useStore";
import type { Plan } from "@/types";
import { DiscoverCommentsSheet } from "./DiscoverCommentsSheet";

interface DiscoverFeedProps {
  plans: Plan[];
  onBack: () => void;
}

export function DiscoverFeed({ plans, onBack }: DiscoverFeedProps) {
  const t = useTranslations("explore");
  const locale = useLocale();
  const { isSignedIn } = useAuth();
  const { data: categories = [] } = useCategories();
  const boostPlan = useBoostPlan();
  const favoritePlan = useFavoritePlan();
  const sharePlan = useSharePlan();
  const favorites = useStore((s) => s.favorites);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [heartBurstPlanId, setHeartBurstPlanId] = useState<string | null>(null);
  const [commentsPlan, setCommentsPlan] = useState<Plan | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeVideoRef = useRef<HTMLVideoElement>(null);
  const lastTapRef = useRef<{ time: number; planId: string }>({ time: 0, planId: "" });
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    };
  }, []);

  const handleScroll = useCallback(() => {
    const container = containerRef.current;
    if (!container || container.clientHeight === 0) return;
    const newIndex = Math.round(container.scrollTop / container.clientHeight);
    if (newIndex !== currentIndex && newIndex >= 0 && newIndex < plans.length) {
      setCurrentIndex(newIndex);
      setPaused(false);
    }
  }, [currentIndex, plans.length]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, [handleScroll]);

  const handleLike = useCallback(
    (planId: string) => {
      if (!IS_MOCK_MODE && !isSignedIn) {
        toast.info("Connectez-vous pour aimer ce plan.");
        return;
      }
      boostPlan.mutate(planId);
    },
    [boostPlan, isSignedIn]
  );

  const handleFavorite = useCallback(
    (planId: string) => {
      if (!IS_MOCK_MODE && !isSignedIn) {
        toast.info("Connectez-vous pour sauvegarder ce plan.");
        return;
      }
      favoritePlan.mutate(planId);
    },
    [favoritePlan, isSignedIn]
  );

  const handleShare = useCallback(
    async (plan: Plan) => {
      const shareUrl = `${window.location.origin}/${locale}/plans/${plan.id}`;
      if (isSignedIn || IS_MOCK_MODE) {
        sharePlan.mutate(plan.id);
      }
      if (navigator.share) {
        try {
          await navigator.share({
            title: plan.titre,
            text: plan.description,
            url: shareUrl,
          });
          return;
        } catch {
          return;
        }
      }
      try {
        await navigator.clipboard.writeText(shareUrl);
        toast.success("Lien copié !");
      } catch {
        toast.error("Impossible de copier le lien");
      }
    },
    [locale, isSignedIn, sharePlan]
  );

  const handleSlideTap = (e: React.MouseEvent, plan: Plan) => {
    const now = e.timeStamp;
    const isDoubleTap =
      now - lastTapRef.current.time < 280 && lastTapRef.current.planId === plan.id;

    if (isDoubleTap) {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = { time: 0, planId: "" };
      setHeartBurstPlanId(plan.id);
      setTimeout(() => setHeartBurstPlanId((prev) => (prev === plan.id ? null : prev)), 700);
      if (!plan.is_boosted) {
        handleLike(plan.id);
      }
      return;
    }

    lastTapRef.current = { time: now, planId: plan.id };
    if (plan.video_url && activeVideoRef.current) {
      const videoEl = activeVideoRef.current;
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
      singleTapTimerRef.current = setTimeout(() => {
        if (videoEl.paused) {
          videoEl.play().catch(() => {});
          setPaused(false);
        } else {
          videoEl.pause();
          setPaused(true);
        }
      }, 240);
    }
  };

  if (plans.length === 0) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-[var(--color-bg-page)] px-6">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-[var(--color-primary-light)]">
          <Compass size={40} className="text-[var(--color-primary)]" />
        </div>
        <h2 className="text-xl font-bold text-[var(--color-text-primary)]">
          {t("noMorePlans")}
        </h2>
        <p className="text-center text-sm text-[var(--color-text-tertiary)]">
          {t("noMorePlansDesc")}
        </p>
        <button
          onClick={onBack}
          className="mt-4 rounded-xl bg-[var(--color-primary)] px-6 py-3 text-sm font-bold text-white"
        >
          {t("backToMap")}
        </button>
      </div>
    );
  }

  return (
    <div className="relative h-dvh bg-black">
      {/* Back button */}
      <button
        onClick={onBack}
        className="absolute top-[calc(env(safe-area-inset-top)+1rem)] left-4 z-50 flex h-10 w-10 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md transition-all hover:bg-black/60 active:scale-90"
        aria-label={t("backToMap")}
      >
        <ArrowLeft size={20} />
      </button>

      {/* Top right: Mute button only */}
      <div className="absolute top-[calc(env(safe-area-inset-top)+1rem)] right-4 z-50 flex items-center gap-2">
        {plans[currentIndex]?.video_url && (
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? "Activer le son" : "Couper le son"}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md transition-all hover:bg-black/70 active:scale-90"
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        )}
      </div>

      {/* Scrollable container */}
      <div
        ref={containerRef}
        className="no-scrollbar h-full overscroll-none snap-y snap-mandatory overflow-y-scroll bg-neutral-950"
      >
        {plans.map((plan, index) => {
          const cat = resolvePlanCategoryMeta(plan, categories, locale);
          const isLiked = Boolean(plan.is_boosted);
          const isFavorited = IS_MOCK_MODE
            ? favorites.includes(plan.id)
            : (plan.is_favorited ?? favorites.includes(plan.id));
          const isCurrent = index === currentIndex;
          const isVisible = Math.abs(index - currentIndex) <= 1;
          const videoSrc = getCloudinaryVideoUrl(plan.video_url);
          const posterSrc =
            getCloudinaryImageUrl(plan.image_url, 1080) ?? getCloudinaryVideoPoster(plan.video_url);

          return (
            <div
              key={plan.id}
              onClick={(e) => handleSlideTap(e, plan)}
              className="relative flex h-dvh w-full snap-start snap-always items-center justify-center select-none md:py-4"
            >
              {/* Centered TikTok / Reels stage (full-bleed on mobile, portrait frame on desktop) */}
              <div className="relative h-full w-full overflow-hidden bg-black md:max-w-[460px] md:rounded-3xl md:border md:border-white/15 md:shadow-2xl">
                {/* Ambient blurred poster backdrop so any aspect ratio fits cleanly */}
                {isVisible && posterSrc && (
                  <Image
                    src={getCloudinaryImageUrl(plan.image_url, 400) ?? posterSrc}
                    alt=""
                    fill
                    aria-hidden="true"
                    className="scale-110 object-cover opacity-35 blur-2xl"
                    sizes="(max-width: 768px) 100vw, 460px"
                  />
                )}

                {/* Main media without stretching or harsh cropping (object-contain on mobile & desktop) */}
                {isCurrent && videoSrc ? (
                  <video
                    ref={activeVideoRef}
                    src={videoSrc}
                    poster={posterSrc}
                    autoPlay
                    muted={muted}
                    loop
                    playsInline
                    preload="metadata"
                    className="relative z-10 h-full w-full object-contain object-center"
                  />
                ) : isVisible && posterSrc ? (
                  <Image
                    src={posterSrc}
                    alt={plan.titre}
                    fill
                    className="relative z-10 object-contain object-center"
                    sizes="(max-width: 768px) 100vw, 460px"
                    priority={index <= 1}
                  />
                ) : null}

                {/* Gradient overlay */}
                <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-black/85 via-black/15 to-black/30" />

                {/* Pause indicator */}
                {isCurrent && plan.video_url && paused && (
                  <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md">
                      <Play size={28} className="ml-1 fill-white" />
                    </div>
                  </div>
                )}

                {/* Double-tap heart burst */}
                {heartBurstPlanId === plan.id && (
                  <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
                    <Heart size={88} className="animate-ping fill-red-500 text-red-500 drop-shadow-2xl" />
                  </div>
                )}

                {/* ─── Right side actions (TikTok-style) ─── */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-4 md:right-4 md:bottom-8"
                >
                  {/* Like (Heart -> boost) */}
                  <button
                    type="button"
                    onClick={() => handleLike(plan.id)}
                    className="flex cursor-pointer flex-col items-center gap-1 transition-transform active:scale-90"
                    aria-label="J'aime"
                  >
                    <div
                      className={cn(
                        "flex h-12 w-12 items-center justify-center rounded-full transition-all",
                        isLiked
                          ? "scale-105 bg-red-500 text-white shadow-lg shadow-red-500/40"
                          : "bg-black/45 text-white hover:bg-black/60"
                      )}
                    >
                      <Heart size={22} className={cn(isLiked && "fill-white")} />
                    </div>
                    <span className="text-xs font-semibold text-white">{plan.boosts_count ?? 0}</span>
                  </button>

                {/* Comment */}
                <button
                  type="button"
                  onClick={() => setCommentsPlan(plan)}
                  className="flex cursor-pointer flex-col items-center gap-1 transition-transform active:scale-90"
                  aria-label="Commentaires"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-black/45 text-white transition-colors hover:bg-black/60">
                    <MessageCircle size={22} />
                  </div>
                  <span className="text-xs font-semibold text-white">{plan.comments_count ?? 0}</span>
                </button>

                {/* Save (Bookmark -> favorite) */}
                <button
                  type="button"
                  onClick={() => handleFavorite(plan.id)}
                  className="flex cursor-pointer flex-col items-center gap-1 transition-transform active:scale-90"
                  aria-label="Sauvegarder"
                >
                  <div
                    className={cn(
                      "flex h-12 w-12 items-center justify-center rounded-full transition-all",
                      isFavorited
                        ? "scale-105 bg-[var(--color-primary)] text-white shadow-lg shadow-[var(--color-primary)]/40"
                        : "bg-black/45 text-white hover:bg-black/60"
                    )}
                  >
                    <Bookmark size={22} className={cn(isFavorited && "fill-white")} />
                  </div>
                </button>

                {/* Share */}
                <button
                  type="button"
                  onClick={() => handleShare(plan)}
                  className="flex cursor-pointer flex-col items-center gap-1 transition-transform active:scale-90"
                  aria-label="Partager"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-black/45 text-white transition-colors hover:bg-black/60">
                    <Share2 size={22} />
                  </div>
                  <span className="text-xs font-semibold text-white">{plan.shares_count ?? 0}</span>
                </button>
              </div>

              {/* ─── Bottom info overlay ─── */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-16 bottom-[calc(2.5rem+env(safe-area-inset-bottom))] left-0 z-20 px-4 md:bottom-7 md:px-6"
              >
                {/* Author clickable -> public profile */}
                {plan.author && (
                  <Link
                    href={`/${locale}/users/${plan.user_id}`}
                    className="mb-3 inline-flex items-center gap-2 hover:opacity-85"
                  >
                    <div className="relative h-9 w-9 overflow-hidden rounded-full border-2 border-white/50">
                      {plan.author.avatar_url ? (
                        <Image
                          src={plan.author.avatar_url}
                          alt={plan.author.nom}
                          fill
                          className="object-cover"
                          sizes="36px"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-[var(--color-primary)] text-xs font-bold text-white">
                          {plan.author.nom.charAt(0)}
                        </div>
                      )}
                    </div>
                    <span className="text-sm font-semibold text-white drop-shadow-md">
                      {plan.author.nom}
                    </span>
                  </Link>
                )}

                <h2 className="mb-2 text-xl font-bold leading-tight text-white drop-shadow-lg md:text-2xl">
                  {plan.titre}
                </h2>

                <div className="mb-5 flex items-center gap-3">
                  <span className="flex items-center gap-1 text-xs text-white/80">
                    <MapPin size={12} />
                    {plan.ville}
                  </span>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white"
                    style={{ backgroundColor: `${cat.color}99` }}
                  >
                    {cat.label}
                  </span>
                </div>

                <p className="line-clamp-2 text-sm leading-relaxed text-white/75">
                  {plan.description}
                </p>

                <Link
                  href={`/${locale}/plans/${plan.id}`}
                  className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-primary)] transition-all hover:gap-2.5"
                >
                  {t("viewPlan")} →
                </Link>
              </div>

              {/* Swipe hint — only on first card */}
              <AnimatePresence>
                {index === 0 && currentIndex === 0 && (
                  <motion.div
                    initial={{ opacity: 1, y: 0 }}
                    animate={{ y: [0, -8, 0] }}
                    transition={{
                      repeat: 3,
                      duration: 1.2,
                      delay: 1,
                    }}
                    exit={{ opacity: 0 }}
                    className="pointer-events-none absolute bottom-6 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-1"
                  >
                    <ChevronUp size={20} className="text-white/60" />
                    <span className="text-[10px] font-medium text-white/50">{t("swipeUp")}</span>
                  </motion.div>
                )}
              </AnimatePresence>
              </div>
            </div>
          );
        })}
      </div>

      {/* ═══ Comments Bottom Sheet ═══ */}
      <DiscoverCommentsSheet plan={commentsPlan} onClose={() => setCommentsPlan(null)} />
    </div>
  );
}
