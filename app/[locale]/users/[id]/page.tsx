"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useAuth } from "@clerk/nextjs";
import { motion } from "motion/react";
import { Share2, MapPin, Zap, Eye, MessageCircle, BadgeCheck, Video, Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn, getCloudinaryImageUrl, getCloudinaryVideoPoster } from "@/lib/utils";
import { usePublicUser, useFollowUser } from "@/hooks/useUsers";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { usePlans } from "@/hooks/usePlans";
import { IS_MOCK_MODE } from "@/lib/api";
import type { Plan } from "@/types";

function ProfileAvatar({
  src,
  name,
  isVerified = false,
  size = 96,
}: {
  src?: string | null;
  name: string;
  isVerified?: boolean;
  size?: number;
}) {
  const [error, setError] = useState(false);
  const initials = (name || "U")
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="relative mx-auto" style={{ width: size + 8, height: size + 8 }}>
      <div
        className="absolute inset-0 rounded-full border-[3px] border-[var(--color-border)]"
        style={{ width: size + 8, height: size + 8 }}
      />
      {src && !error ? (
        <Image
          src={src}
          alt={name}
          width={size}
          height={size}
          onError={() => setError(true)}
          className="absolute top-1 left-1 rounded-full object-cover"
          style={{ width: size, height: size }}
        />
      ) : (
        <div
          className="absolute top-1 left-1 flex items-center justify-center rounded-full bg-[var(--color-primary)] font-bold text-white"
          style={{ width: size, height: size, fontSize: size * 0.36 }}
        >
          {initials}
        </div>
      )}
      {isVerified && (
        <div className="absolute right-0 -bottom-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[var(--color-bg-card)] bg-blue-500">
          <BadgeCheck className="h-4 w-4 text-white" />
        </div>
      )}
    </div>
  );
}

function StatItem({ value, label }: { value: number; label: string }) {
  const formatted =
    value >= 1000 ? `${(value / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(value);

  return (
    <div className="flex flex-col items-center">
      <span className="text-xl font-bold text-[var(--color-text-primary)]">{formatted}</span>
      <span className="text-xs text-[var(--color-text-tertiary)]">{label}</span>
    </div>
  );
}

function CreatorPlanCard({ plan, locale, index }: { plan: Plan; locale: string; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.04, 0.3) }}
    >
      <Link
        href={`/${locale}/plans/${plan.id}`}
        className="group relative flex aspect-[4/5] overflow-hidden rounded-2xl bg-[var(--color-bg-card)] transition-shadow hover:shadow-lg"
      >
        {(() => {
          const thumbSrc =
            getCloudinaryImageUrl(plan.image_url, 600) ??
            getCloudinaryVideoPoster(plan.video_url);
          return thumbSrc ? (
            <Image
              src={thumbSrc}
              alt={plan.titre}
              fill
              className="object-cover transition-transform duration-500 group-hover:scale-105"
              sizes="(max-width: 640px) 50vw, 33vw"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[var(--color-primary-light)] to-[var(--color-bg-surface)]" />
          );
        })()}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />

        {plan.video_url && (
          <span className="absolute top-2.5 right-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white">
            <Video className="h-3.5 w-3.5" />
          </span>
        )}

        <div className="absolute right-0 bottom-0 left-0 p-3">
          <h3 className="line-clamp-2 text-sm leading-tight font-bold text-white drop-shadow-sm">
            {plan.titre}
          </h3>
          <div className="mt-1.5 flex items-center gap-2 text-[11px] text-white/75">
            <span className="flex items-center gap-0.5">
              <Zap className="h-3 w-3" />
              {plan.boosts_count}
            </span>
            <span className="flex items-center gap-0.5">
              <Eye className="h-3 w-3" />
              {plan.views_count ?? 0}
            </span>
            <span className="flex items-center gap-0.5">
              <MessageCircle className="h-3 w-3" />
              {plan.comments_count}
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

export default function PublicUserProfilePage() {
  const params = useParams();
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("profile.page");
  const userId = params.id as string;
  const { isSignedIn } = useAuth();
  const { data: currentUser } = useCurrentUser();
  const { data: publicUser, isLoading, isError } = usePublicUser(userId);
  const { data: creatorPlans = [], isLoading: isLoadingCreatorPlans } = usePlans({
    userId,
    enabled: Boolean(userId),
  });
  const followUser = useFollowUser(userId);

  const isOwnProfile = Boolean(currentUser?.id && currentUser.id === userId);
  const following = publicUser?.is_following ?? false;

  const userPlans = useMemo(() => {
    if (publicUser?.plans && publicUser.plans.length > 0) {
      return publicUser.plans;
    }
    return creatorPlans;
  }, [publicUser?.plans, creatorPlans]);

  const postsCount = publicUser?.plans_count ?? userPlans.length;
  const likesCount =
    publicUser?.likes_count ?? userPlans.reduce((sum, p) => sum + (p.boosts_count ?? 0), 0);
  const followersCount = publicUser?.followers_count ?? 0;
  const followingCount = publicUser?.following_count ?? 0;
  const isVerified = publicUser?.role === "admin" || publicUser?.role === "moderator";

  const handleFollow = () => {
    if (!IS_MOCK_MODE && !isSignedIn) {
      toast.info("Connectez-vous pour suivre ce créateur.");
      return;
    }
    followUser.mutate(undefined, {
      onSuccess: () => {
        toast.success(following ? "Abonnement retiré" : "Vous suivez ce créateur !");
      },
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--color-bg-page)] pt-12">
        <div className="mx-auto max-w-2xl px-4">
          <div className="flex flex-col items-center gap-4">
            <div className="h-[104px] w-[104px] animate-pulse rounded-full bg-[var(--color-border)]" />
            <div className="h-6 w-40 animate-pulse rounded-lg bg-[var(--color-border)]" />
            <div className="h-4 w-24 animate-pulse rounded-lg bg-[var(--color-border)]" />
            <div className="h-4 w-64 animate-pulse rounded-lg bg-[var(--color-border)]" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !publicUser) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 bg-[var(--color-bg-page)] px-4 text-center">
        <h1 className="text-xl font-bold text-[var(--color-text-primary)]">{t("notFound")}</h1>
        <button
          type="button"
          onClick={() => {
            if (typeof window !== "undefined" && window.history.length > 1) {
              router.back();
            } else {
              router.push(`/${locale}/plans`);
            }
          }}
          className="rounded-full bg-[var(--color-primary)] px-6 py-2.5 text-sm font-semibold text-white"
        >
          Retour
        </button>
      </div>
    );
  }

  const profileName = publicUser.nom || "Créateur";
  const profileUsername = profileName.toLowerCase().replace(/\s+/g, "_");

  return (
    <div className="min-h-screen bg-[var(--color-bg-page)] pb-28 md:pb-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="mx-auto max-w-2xl px-4 pt-8"
      >
        <div className="flex flex-col items-center">
          <ProfileAvatar
            src={publicUser.avatar_url}
            name={profileName}
            isVerified={isVerified}
            size={96}
          />

          <h1 className="mt-4 text-xl font-bold tracking-tight text-[var(--color-text-primary)]">
            {profileName}
          </h1>
          <p className="mt-0.5 text-sm text-[var(--color-text-tertiary)]">@{profileUsername}</p>

          {publicUser.bio && (
            <p className="mt-3 max-w-sm text-center text-sm leading-relaxed text-[var(--color-text-secondary)]">
              {publicUser.bio}
            </p>
          )}

          {publicUser.ville && (
            <div className="mt-2 flex items-center gap-1 text-xs text-[var(--color-text-tertiary)]">
              <MapPin size={12} className="text-[var(--color-primary)]" />
              <span>{publicUser.ville}</span>
            </div>
          )}
        </div>

        {/* ─── Stats (TikTok-style : Publications · J'aime · Abonnés · Abonnements) ─── */}
        <div className="mt-6 flex items-center justify-center gap-6 sm:gap-10">
          <StatItem value={postsCount} label={t("stats.posts")} />
          <div className="h-8 w-px bg-[var(--color-border)]" />
          <StatItem value={likesCount} label={t("stats.likes")} />
          <div className="h-8 w-px bg-[var(--color-border)]" />
          <StatItem value={followersCount} label={t("stats.followers")} />
          <div className="h-8 w-px bg-[var(--color-border)]" />
          <StatItem value={followingCount} label={t("stats.following")} />
        </div>

        {/* ─── Action buttons ─── */}
        <div className="mt-6 flex items-center gap-3">
          {isOwnProfile ? (
            <Link
              href={`/${locale}/profile/edit`}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--color-primary)] px-5 py-3 text-sm font-bold text-white shadow-md transition-all hover:bg-[var(--color-primary-hover)]"
            >
              {t("editProfile")}
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleFollow}
              disabled={followUser.isPending}
              className={cn(
                "flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold transition-all active:scale-[0.97] disabled:opacity-60",
                following
                  ? "border border-[var(--color-border)] bg-[var(--color-bg-card)] text-[var(--color-text-primary)]"
                  : "bg-[var(--color-primary)] text-white shadow-[var(--color-primary)]/25 shadow-md hover:bg-[var(--color-primary-hover)]"
              )}
            >
              {followUser.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {following ? t("following") : t("follow")}
            </button>
          )}

          <button
            type="button"
            onClick={async () => {
              if (typeof navigator !== "undefined" && navigator.share) {
                try {
                  await navigator.share({
                    title: profileName,
                    text: t("shareTitle", { name: profileName }),
                    url: window.location.href,
                  });
                  return;
                } catch {
                  return;
                }
              }
              if (typeof navigator !== "undefined") {
                try {
                  await navigator.clipboard.writeText(window.location.href);
                  toast.success("Lien du profil copié !");
                } catch {
                  toast.error("Impossible de copier le lien");
                }
              }
            }}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] transition-all hover:border-[var(--color-border-strong)] hover:bg-[var(--color-bg-surface)] active:scale-95"
            aria-label={t("shareProfile")}
          >
            <Share2 className="h-5 w-5 text-[var(--color-text-secondary)]" />
          </button>
        </div>

        {/* ─── Publications Grid (TikTok-style) ─── */}
        <div className="mt-8 border-t border-[var(--color-border)] pt-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold tracking-wider text-[var(--color-text-secondary)] uppercase">
              {t("tabs.posts")} ({userPlans.length})
            </h2>
          </div>

          {isLoadingCreatorPlans && userPlans.length === 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-[4/5] animate-pulse rounded-2xl bg-[var(--color-border)]"
                />
              ))}
            </div>
          ) : userPlans.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] py-12 text-center">
              <Camera className="mb-3 h-10 w-10 text-[var(--color-text-tertiary)] opacity-40" />
              <p className="text-sm font-semibold text-[var(--color-text-secondary)]">
                {t("empty.posts")}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {userPlans.map((p, idx) => (
                <CreatorPlanCard key={p.id} plan={p} locale={locale} index={idx} />
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
