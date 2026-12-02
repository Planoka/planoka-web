"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { useAuth } from "@clerk/nextjs";
import {
  MapPin,
  Heart,
  MessageCircle,
  Share2,
  Zap,
  MoreVertical,
  Flag,
  Copy,
  EyeOff,
  Video as VideoIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useStore } from "@/store/useStore";
import { useCategories } from "@/hooks/useCategories";
import { useBoostPlan, useFavoritePlan, useSharePlan } from "@/hooks/usePlans";
import { IS_MOCK_MODE } from "@/lib/api";
import { resolvePlanCategoryMeta } from "@/lib/category-meta";
import { ReportPlanDialog } from "@/components/plans/ReportPlanDialog";
import { cn } from "@/lib/utils";
import type { Plan } from "@/types";
import { toast } from "sonner";

type PlanCardProps = {
  plan: Plan;
};

// Hauteurs fixes pour desktop (masonry)
const HEIGHT_CLASSES = [
  "md:h-[320px]",
  "md:h-[280px]",
  "md:h-[360px]",
  "md:h-[300px]",
  "md:h-[340px]",
  "md:h-[260px]",
];

function getCloudinaryVideoPoster(videoUrl?: string | null): string | undefined {
  if (!videoUrl) return undefined;
  if (videoUrl.includes("res.cloudinary.com") && videoUrl.includes("/video/upload/")) {
    return videoUrl.replace(/\.(mp4|mov|webm|mkv|avi)(\?.*)?$/i, ".jpg$2");
  }
  return undefined;
}

export function PlanCard({ plan }: PlanCardProps) {
  const router = useRouter();
  const locale = useLocale();
  const { isSignedIn } = useAuth();
  const { data: categories = [] } = useCategories();
  const cat = resolvePlanCategoryMeta(plan, categories, locale);
  const toggleFavorite = useStore((s) => s.toggleFavorite);
  const storeFavorited = useStore((s) => s.favorites.includes(plan.id));
  const boostPlan = useBoostPlan();
  const favoritePlan = useFavoritePlan();
  const sharePlan = useSharePlan();

  const cardRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [optimisticFav, setOptimisticFav] = useState<boolean | null>(null);
  const [boosted, setBoosted] = useState(plan.is_boosted ?? false);
  const [boostCount, setBoostCount] = useState(plan.boosts_count);
  const [shareCount, setShareCount] = useState(plan.shares_count);
  const [showMenu, setShowMenu] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showHeartBurst, setShowHeartBurst] = useState(false);

  const favorited =
    optimisticFav ?? (IS_MOCK_MODE ? storeFavorited : (plan.is_favorited ?? storeFavorited));

  const heightIndex = plan.id.charCodeAt(plan.id.length - 1) % HEIGHT_CLASSES.length;
  const heightClass = HEIGHT_CLASSES[heightIndex];

  // Lecture vidéo style Pinterest au scroll (joue quand >= 60% visible, pause sinon)
  useEffect(() => {
    const video = videoRef.current;
    const container = cardRef.current;
    if (!video || !container || !plan.video_url) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      },
      { threshold: 0.6 }
    );

    observer.observe(container);
    return () => observer.disconnect();
  }, [plan.video_url]);

  const handleFavorite = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!IS_MOCK_MODE && !isSignedIn) {
      toast.info("Connectez-vous pour enregistrer vos favoris.");
      return;
    }
    const next = !favorited;
    setOptimisticFav(next);
    toggleFavorite(plan.id);
    favoritePlan.mutate(plan.id, {
      onError: () => setOptimisticFav(!next),
    });
  };

  const handleBoost = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!IS_MOCK_MODE && !isSignedIn) {
      toast.info("Connectez-vous pour booster ce plan.");
      return;
    }
    const next = !boosted;
    setBoosted(next);
    setBoostCount((c) => Math.max(0, c + (next ? 1 : -1)));
    boostPlan.mutate(plan.id, {
      onError: () => {
        setBoosted(!next);
        setBoostCount((c) => Math.max(0, c + (next ? -1 : 1)));
      },
    });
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
      setShareCount((c) => c + 1);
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
      toast.success("Lien copié dans le presse-papier !");
    } catch {
      toast.error("Impossible de copier le lien");
    }
  };

  const handleDoubleTapLike = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setShowHeartBurst(true);
    setTimeout(() => setShowHeartBurst(false), 750);
    if (!favorited) {
      handleFavorite(e);
    }
  };

  const videoPoster = plan.image_url ?? getCloudinaryVideoPoster(plan.video_url);

  return (
    <motion.div
      ref={cardRef}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.35 }}
      className={cn("relative mb-4 w-full break-inside-avoid", showMenu ? "z-40" : "z-0")}
    >
      <Link
        href={`/${locale}/plans/${plan.id}`}
        onDoubleClick={handleDoubleTapLike}
        className={`group relative flex w-full overflow-hidden bg-[var(--color-bg-card)]
          h-[calc(100svh-180px)] min-h-[500px] max-h-[720px] rounded-[28px] shadow-xl
          md:h-[320px] md:min-h-0 md:max-h-none md:rounded-2xl md:shadow-sm ${heightClass}`}
      >
        {plan.video_url ? (
          <video
            ref={videoRef}
            src={plan.video_url}
            poster={videoPoster}
            muted
            loop
            playsInline
            preload="metadata"
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : plan.image_url ? (
          <Image
            src={plan.image_url}
            alt={plan.titre}
            fill
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-105 md:duration-500"
            sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[var(--color-primary-light)] to-[var(--color-bg-surface)]" />
        )}

        {/* Gradient overlay */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 via-[40%] to-transparent md:from-black/65" />

        {/* Double-tap heart burst */}
        {showHeartBurst && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
            <Heart className="h-20 w-20 animate-ping fill-red-500 text-red-500 drop-shadow-2xl" />
          </div>
        )}

        {/* ═══ TOP SECTION ═══ */}
        <div className={cn("absolute top-0 left-0 right-0 p-4 sm:p-5", showMenu ? "z-30" : "z-20")}>
          <div className="flex items-start justify-between">
            {/* Badge Catégorie + indicateur vidéo */}
            <div className="flex items-center gap-1.5">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white shadow-lg"
                style={{ backgroundColor: `${cat.color}E6` }}
              >
                {cat.label}
              </span>
              {plan.video_url && (
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/65 text-white shadow-md">
                  <VideoIcon className="h-3.5 w-3.5" />
                </span>
              )}
            </div>

            {/* Boutons d'action - Top Right */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleFavorite}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/90 shadow-lg transition-all hover:scale-110 active:scale-90"
                aria-label={favorited ? "Retirer des favoris" : "Ajouter aux favoris"}
              >
                <Heart
                  className={`h-5 w-5 transition-colors ${
                    favorited ? "fill-red-500 text-red-500" : "text-gray-800"
                  }`}
                />
              </button>

              <div className="relative">
                <button
                  type="button"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-black/65 text-white transition-all hover:scale-110 hover:bg-black/80 active:scale-90"
                  aria-label="Plus d'options"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowMenu((prev) => !prev);
                  }}
                >
                  <MoreVertical className="h-5 w-5" />
                </button>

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
                    <div className="absolute right-0 top-12 z-50 w-48 rounded-2xl border border-white/15 bg-neutral-900 p-2 shadow-2xl">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          navigator.clipboard.writeText(`${window.location.origin}/${locale}/plans/${plan.id}`);
                          toast.success("Lien copié");
                          setShowMenu(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white hover:bg-white/10"
                      >
                        <Copy className="h-4 w-4" /> Copier le lien
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          toast.info("Plan masqué");
                          setShowMenu(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white hover:bg-white/10"
                      >
                        <EyeOff className="h-4 w-4" /> Masquer ce plan
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setShowMenu(false);
                          if (!IS_MOCK_MODE && !isSignedIn) {
                            toast.info("Connectez-vous pour signaler un plan.");
                            return;
                          }
                          setShowReport(true);
                        }}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-400 hover:bg-white/10"
                      >
                        <Flag className="h-4 w-4" /> Signaler
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ═══ BOTTOM INFO SECTION ═══ */}
        <div className="absolute bottom-0 left-0 right-0 z-10 p-4 pb-5 sm:p-5 sm:pb-6">
          {/* Auteur */}
          <div className="mb-2 flex items-center gap-2">
            <div className="h-7 w-7 overflow-hidden rounded-full bg-[var(--color-bg-surface)]">
              {plan.author?.avatar_url ? (
                <Image
                  src={plan.author.avatar_url}
                  alt={plan.author.nom}
                  width={28}
                  height={28}
                  className="object-cover"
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
          <h3 className="mb-1 text-xl font-bold leading-tight text-white drop-shadow-lg sm:text-2xl">
            {plan.titre}
          </h3>

          {/* Ville */}
          <div className="mb-4 flex items-center gap-1.5 text-sm text-white/90">
            <MapPin className="h-4 w-4" />
            <span>{plan.ville}</span>
          </div>

          {/* ═══ STATS ROW : Boost · Commentaires · Partage ═══ */}
          <div className="flex items-center justify-between border-t border-white/20 pt-3">
            <button
              type="button"
              onClick={handleBoost}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition-all ${
                boosted
                  ? "bg-[var(--color-primary)] text-white"
                  : "bg-white/20 text-white backdrop-blur-md hover:bg-white/30"
              }`}
              aria-label="Booster"
            >
              <Zap className={`h-4 w-4 ${boosted ? "fill-white" : ""}`} />
              <span>{boostCount}</span>
            </button>

            <button
              type="button"
              onClick={handleCommentClick}
              className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium text-white/90 transition-all hover:bg-white/20 hover:text-white active:scale-95"
              aria-label={`Voir les ${plan.comments_count} commentaires`}
            >
              <MessageCircle className="h-4 w-4" />
              <span>{plan.comments_count}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium text-white/90 transition-all hover:bg-white/20 hover:text-white active:scale-95"
              aria-label="Partager ce plan"
            >
              <Share2 className="h-4 w-4" />
              <span>{shareCount}</span>
            </button>
          </div>
        </div>
      </Link>
      <ReportPlanDialog planId={plan.id} open={showReport} onOpenChange={setShowReport} />
    </motion.div>
  );
}
