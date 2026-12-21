"use client";

import { Suspense, useState, useRef, useCallback, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useAuth, useUser } from "@clerk/nextjs";
import { m, motion, AnimatePresence } from "motion/react";
import { useMotionLevel } from "@/lib/motion";
import {
  ArrowLeft,
  MoreHorizontal,
  MapPin,
  Zap,
  Bookmark,
  Share2,
  MessageCircle,
  Send,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Flag,
  Link as LinkIcon,
  Check,
  Trash2,
  Pencil,
  Navigation,
  Loader2,
  Banknote,
  Eye,
  Clock,
  Music2,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/common/WhatsAppIcon";
import { notify } from "@/lib/notify";
import {
  buildWhatsAppUrl,
  cn,
  getCloudinaryImageUrl,
  getCloudinaryVideoPoster,
  getPlayableVideoSource,
} from "@/lib/utils";
import {
  usePlan,
  useBoostPlan,
  useFavoritePlan,
  useSharePlan,
  useUpdatePlan,
  useDeletePlan,
} from "@/hooks/usePlans";
import { useCategories } from "@/hooks/useCategories";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { usePublicUser, useFollowUser } from "@/hooks/useUsers";
import { useComments, useAddComment, useDeleteComment } from "@/hooks/useComments";
import { eventsApi, IS_MOCK_MODE } from "@/lib/api";
import { getOrCreateFeedSessionId } from "@/lib/feed-session";
import { getCategoryLabel, resolvePlanCategoryMeta } from "@/lib/category-meta";
import { sanitizePlanMediaForUpdate } from "@/lib/media-builder";
import { DESCRIPTION_MIN, TITLE_MIN } from "@/lib/constants";
import type { Plan, Comment, PlanMusic } from "@/types";
import { MusicPickerSheet } from "@/components/plans/MusicPickerSheet";
import { ReportPlanDialog } from "@/components/plans/ReportPlanDialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useStore } from "@/store/useStore";

/* ─── Time ago helper ─── */
function timeAgo(dateStr: string, t: (key: string) => string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return t("justNow");
  if (mins < 60) return `${mins}${t("min")}`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}${t("h")}`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}${t("d")}`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}${t("w")}`;
  const months = Math.floor(days / 30);
  return `${months}${t("mo")}`;
}

/* ─── Avatar Fallback ─── */
function Avatar({
  src,
  name,
  size = 40,
  className,
}: {
  src?: string;
  name: string;
  size?: number;
  className?: string;
}) {
  const [error, setError] = useState(false);
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (!src || error) {
    return (
      <div
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)] font-semibold text-white",
          className
        )}
        style={{ width: size, height: size, fontSize: size * 0.38 }}
      >
        {initials}
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={name}
      width={size}
      height={size}
      onError={() => setError(true)}
      className={cn("shrink-0 rounded-full object-cover", className)}
      style={{ width: size, height: size }}
    />
  );
}

/* ─── Share Sheet ─── */
function ShareSheet({
  plan,
  onClose,
  t,
}: {
  plan: { titre: string; id: string };
  onClose: () => void;
  t: (key: string) => string;
}) {
  const [copied, setCopied] = useState(false);
  const url = typeof window !== "undefined" ? window.location.href : "";

  const copyLink = () => {
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    notify.successMessage(t("linkCopied"));
  };

  const shareItems = [
    {
      label: t("copyLink"),
      icon: copied ? Check : LinkIcon,
      action: copyLink,
      color: "#6b6b6b",
      svgContent: null,
    },
    {
      label: "WhatsApp",
      icon: null,
      svgContent: (
        <svg viewBox="0 0 24 24" fill="currentColor" width={20} height={20}>
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893A11.821 11.821 0 0020.464 3.488" />
        </svg>
      ),
      action: () => {
        window.open(
          `https://wa.me/?text=${encodeURIComponent(`${plan.titre} — ${url}`)}`,
          "_blank",
          "noopener,noreferrer"
        );
        onClose();
      },
      color: "#25D366",
    },
    {
      label: "Twitter / X",
      icon: null,
      svgContent: (
        <svg viewBox="0 0 24 24" fill="currentColor" width={20} height={20}>
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.746l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      ),
      action: () => {
        window.open(
          `https://twitter.com/intent/tweet?text=${encodeURIComponent(plan.titre)}&url=${encodeURIComponent(url)}`,
          "_blank",
          "noopener,noreferrer"
        );
        onClose();
      },
      color: "#000000",
    },
    {
      label: "Facebook",
      icon: null,
      svgContent: (
        <svg viewBox="0 0 24 24" fill="currentColor" width={20} height={20}>
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      ),
      action: () => {
        window.open(
          `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
          "_blank",
          "noopener,noreferrer"
        );
        onClose();
      },
      color: "#1877F2",
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 30, stiffness: 400 }}
        className="w-full max-w-lg rounded-t-3xl bg-[var(--color-bg-page)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[var(--color-border-strong)]" />
        <h3 className="mb-5 text-center text-base font-bold text-[var(--color-text-primary)]">
          {t("sharePlan")}
        </h3>
        <div className="grid grid-cols-4 gap-3">
          {shareItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                onClick={item.action}
                className="flex flex-col items-center gap-2 rounded-2xl p-3 transition-colors hover:bg-[var(--color-text-primary)]/[0.04] active:scale-95"
              >
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-2xl"
                  style={{ backgroundColor: `${item.color}18`, color: item.color }}
                >
                  {item.svgContent ?? (Icon ? <Icon size={20} /> : null)}
                </div>
                <span className="text-center text-[11px] leading-tight font-medium text-[var(--color-text-secondary)]">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
        <button
          onClick={onClose}
          className="mt-4 w-full rounded-2xl bg-[var(--color-text-primary)]/[0.05] py-3.5 text-sm font-semibold text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-text-primary)]/[0.09]"
        >
          {t("cancel")}
        </button>
      </motion.div>
    </motion.div>
  );
}

/* ─── Comment Item (editorial, integrated directly into page flow) ─── */
function CommentItem({
  comment,
  planId,
  locale,
  depth = 0,
  currentUserId,
  currentUserAvatar,
  currentUserName,
  isSignedIn,
}: {
  comment: Comment;
  planId: string;
  locale: string;
  depth?: number;
  currentUserId?: string;
  currentUserAvatar?: string;
  currentUserName?: string;
  isSignedIn?: boolean;
}) {
  const t = useTranslations("plan.detail");
  const timeT = useTranslations("plan.detail.time");

  const [showReplyInput, setShowReplyInput] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [showReplies, setShowReplies] = useState(depth === 0);
  const addComment = useAddComment(planId);
  const deleteComment = useDeleteComment(planId);

  const canDelete = Boolean(currentUserId && comment.user_id === currentUserId);

  const handleReply = () => {
    if (!replyText.trim()) return;
    if (!IS_MOCK_MODE && !isSignedIn) {
      notify.info("signInToReply");
      return;
    }
    addComment.mutate(
      { contenu: replyText.trim(), parent_id: comment.id },
      {
        onSuccess: () => {
          setReplyText("");
          setShowReplyInput(false);
          notify.successMessage(t("replyAdded"));
        },
      }
    );
  };

  const hasReplies = comment.replies && comment.replies.length > 0;

  return (
    <div className={cn("flex gap-3", depth > 0 ? "pt-3" : "py-3.5")}>
      <Link href={`/${locale}/users/${comment.user_id}`} className="shrink-0 pt-0.5">
        <Avatar
          src={comment.author?.avatar_url}
          name={comment.author?.nom ?? "?"}
          size={depth > 0 ? 28 : 34}
        />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-2">
            <Link
              href={`/${locale}/users/${comment.user_id}`}
              className="text-[13.5px] font-semibold text-[var(--color-text-primary)] hover:underline"
            >
              {comment.author?.nom ?? "Anonyme"}
            </Link>
            <span className="text-[11px] text-[var(--color-text-tertiary)]">
              {timeAgo(comment.created_at, timeT)}
            </span>
          </div>

          {canDelete && (
            <button
              type="button"
              onClick={() => deleteComment.mutate(comment.id)}
              disabled={deleteComment.isPending}
              className="shrink-0 p-1 text-[var(--color-text-tertiary)] transition-colors hover:text-[var(--color-danger)] disabled:opacity-40"
              aria-label="Supprimer ce commentaire"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>

        <p className="mt-0.5 whitespace-pre-line text-sm leading-relaxed text-[var(--color-text-secondary)]">
          {comment.contenu}
        </p>

        {depth === 0 && (
          <div className="mt-1.5 flex items-center gap-4">
            <button
              type="button"
              onClick={() => setShowReplyInput((s) => !s)}
              className="text-xs font-medium text-[var(--color-text-tertiary)] transition-colors hover:text-[var(--color-primary)]"
            >
              {t("reply")}
            </button>

            {hasReplies && (
              <button
                type="button"
                onClick={() => setShowReplies((s) => !s)}
                className="flex items-center gap-1 text-xs font-medium text-[var(--color-primary)] transition-opacity hover:opacity-75"
              >
                {showReplies ? (
                  <>
                    <ChevronUp size={13} />
                    {t("hideReplies")}
                  </>
                ) : (
                  <>
                    <ChevronDown size={13} />
                    {t("viewReplies", { count: comment.replies!.length })}
                  </>
                )}
              </button>
            )}
          </div>
        )}

        <AnimatePresence>
          {showReplyInput && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-2.5 flex items-center gap-2 overflow-hidden"
            >
              <Avatar src={currentUserAvatar} name={currentUserName || "Vous"} size={26} />
              <div className="flex flex-1 items-center gap-2 rounded-full bg-[var(--color-text-primary)]/[0.045] px-3.5 py-1.5 transition-colors focus-within:bg-[var(--color-text-primary)]/[0.07]">
                <input
                  autoFocus
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleReply()}
                  placeholder={`Répondre à ${comment.author?.nom?.split(" ")[0]}...`}
                  className="flex-1 bg-transparent text-sm text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)]"
                />
                <button
                  type="button"
                  onClick={handleReply}
                  disabled={!replyText.trim() || addComment.isPending}
                  className="text-[var(--color-primary)] transition-opacity disabled:opacity-35"
                >
                  <Send size={14} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showReplies && hasReplies && depth === 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-2 overflow-hidden border-l border-[var(--color-border)]/50 pl-3.5"
            >
              {comment.replies!.map((reply) => (
                <CommentItem
                  key={reply.id}
                  comment={reply}
                  planId={planId}
                  locale={locale}
                  depth={1}
                  currentUserId={currentUserId}
                  currentUserAvatar={currentUserAvatar}
                  currentUserName={currentUserName}
                  isSignedIn={isSignedIn}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ─── Blended Loading Skeleton ─── */
function PlanDetailSkeleton() {
  return (
    <div className="min-h-screen bg-[var(--color-bg-page)]">
      <div className="mx-auto max-w-2xl px-4 pt-3 pb-24 sm:px-6">
        <div className="mb-4 flex items-center justify-between py-2">
          <div className="h-9 w-28 animate-pulse rounded-full bg-[var(--color-text-primary)]/[0.06]" />
          <div className="h-9 w-9 animate-pulse rounded-full bg-[var(--color-text-primary)]/[0.06]" />
        </div>
        <div className="h-[58vw] max-h-[460px] w-full animate-pulse rounded-2xl bg-[var(--color-text-primary)]/[0.07]" />
        <div className="mt-6 space-y-3">
          <div className="h-8 w-3/4 animate-pulse rounded-xl bg-[var(--color-text-primary)]/[0.07]" />
          <div className="h-4 w-1/2 animate-pulse rounded-lg bg-[var(--color-text-primary)]/[0.05]" />
        </div>
        <div className="mt-5 flex justify-between border-y border-[var(--color-border)]/40 py-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-7 w-16 animate-pulse rounded-full bg-[var(--color-text-primary)]/[0.06]"
            />
          ))}
        </div>
        <div className="mt-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 animate-pulse rounded-full bg-[var(--color-text-primary)]/[0.07]" />
            <div className="space-y-1.5">
              <div className="h-4 w-28 animate-pulse rounded bg-[var(--color-text-primary)]/[0.07]" />
              <div className="h-3 w-20 animate-pulse rounded bg-[var(--color-text-primary)]/[0.05]" />
            </div>
          </div>
          <div className="h-8 w-20 animate-pulse rounded-full bg-[var(--color-text-primary)]/[0.06]" />
        </div>
      </div>
    </div>
  );
}

/* ─── Main Page ─── */
function PlanDetailContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const locale = useLocale();
  const motionLevel = useMotionLevel();
  const t = useTranslations("plan.detail");
  const timeT = useTranslations("plan.detail.time");
  const planId = params.id as string;
  const { isSignedIn } = useAuth();
  const { user: clerkUser } = useUser();
  const { data: currentUser } = useCurrentUser();
  const currentUserAvatar = currentUser?.avatar_url || clerkUser?.imageUrl || undefined;
  const currentUserName = currentUser?.nom || clerkUser?.fullName || "Vous";

  const { data: plan, isLoading, isError } = usePlan(planId);
  const { data: categories = [] } = useCategories();
  const { data: comments = [], isLoading: commentsLoading } = useComments(planId);
  const { data: publicCreator } = usePublicUser(plan?.user_id ?? null);
  const followUser = useFollowUser(plan?.user_id ?? "");
  const boostPlan = useBoostPlan();
  const favoritePlan = useFavoritePlan();
  const sharePlan = useSharePlan();
  const updatePlan = useUpdatePlan(planId);
  const deletePlan = useDeletePlan();
  const addComment = useAddComment(planId);

  const storeFavorited = useStore((s) => s.favorites.includes(planId));
  const favorited = IS_MOCK_MODE ? storeFavorited : (plan?.is_favorited ?? storeFavorited);

  const [showShare, setShowShare] = useState(false);
  const [showHeartBurst, setShowHeartBurst] = useState(false);
  const [showHeroMenu, setShowHeroMenu] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [dismissedQueryEdit, setDismissedQueryEdit] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [editTitre, setEditTitre] = useState<string | null>(null);
  const [editVille, setEditVille] = useState<string | null>(null);
  const [editCategoryId, setEditCategoryId] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState<string | null>(null);
  const [editShowInReels, setEditShowInReels] = useState<boolean | null>(null);
  const [editMusic, setEditMusic] = useState<PlanMusic | null | undefined>(undefined);
  const [editMuteVideoAudio, setEditMuteVideoAudio] = useState<boolean | null>(null);
  const [showEditMusicPicker, setShowEditMusicPicker] = useState(false);
  const [editMediaOverride, setEditMediaOverride] = useState<Plan["media"] | null>(null);
  const [commentText, setCommentText] = useState("");
  const [showAllComments, setShowAllComments] = useState(false);
  const commentInputRef = useRef<HTMLInputElement>(null);

  const isOwner = Boolean(currentUser?.id && plan?.user_id === currentUser.id);
  const following = publicCreator?.is_following ?? false;
  const wantsQueryEdit = searchParams.get("edit") === "1" && !dismissedQueryEdit;
  const effectiveEditOpen = showEditDialog || (Boolean(isOwner && plan) && wantsQueryEdit);

  useEffect(() => {
    if (!plan || typeof window === "undefined") return;
    if (window.location.hash === "#comments") {
      const target = document.getElementById("comments");
      target?.scrollIntoView({ behavior: "smooth" });
    }
  }, [plan]);

  useEffect(() => {
    if (!plan?.id || plan.status !== "active" || !isSignedIn || IS_MOCK_MODE) return;
    const sessionId = getOrCreateFeedSessionId();
    void eventsApi
      .track({
        planId: plan.id,
        type: "VIEW",
        surface: "FEED",
        sessionId,
        clientEventId: `detail-view:${sessionId}:${plan.id}`,
      })
      .catch(() => {
        // Ignore background analytics errors
      });
  }, [isSignedIn, plan?.id, plan?.status]);

  const handleBackNavigation = useCallback(() => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(`/${locale}/plans`);
    }
  }, [locale, router]);

  const handleToggleFollow = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      if (!IS_MOCK_MODE && !isSignedIn) {
        notify.info("signInToFollow");
        return;
      }
      if (!plan?.user_id) return;
      followUser.mutate(undefined, {
        onSuccess: () => {
          notify.successMessage(following ? t("unfollowed") : t("followed"));
        },
      });
    },
    [followUser, following, isSignedIn, plan?.user_id, t]
  );

  const liked = plan?.is_boosted ?? false;
  const likesCount = plan?.boosts_count ?? 0;

  const cat = plan ? resolvePlanCategoryMeta(plan, categories, locale) : null;

  const handleLike = useCallback(() => {
    if (!IS_MOCK_MODE && !isSignedIn) {
      notify.info("signInToLike");
      return;
    }
    boostPlan.mutate(planId);
  }, [boostPlan, isSignedIn, planId]);

  const handleFavorite = useCallback(() => {
    if (!IS_MOCK_MODE && !isSignedIn) {
      notify.info("signInToSave");
      return;
    }
    const next = !favorited;
    favoritePlan.mutate(planId, {
      onSuccess: () => {
        notify.success(next ? "favoriteAdded" : "favoriteRemoved");
      },
    });
  }, [favoritePlan, isSignedIn, planId, favorited]);

  const handleDoubleTapLike = useCallback(() => {
    setShowHeartBurst(true);
    setTimeout(() => setShowHeartBurst(false), 750);
    if (!liked) {
      if (!IS_MOCK_MODE && !isSignedIn) {
        notify.info("signInToLike");
        return;
      }
      boostPlan.mutate(planId);
    }
  }, [liked, boostPlan, isSignedIn, planId]);

  const handleOpenShare = useCallback(() => {
    setShowShare(true);
    if (isSignedIn || IS_MOCK_MODE) {
      sharePlan.mutate(planId);
    }
  }, [isSignedIn, planId, sharePlan]);

  const handleSubmitComment = useCallback(() => {
    const text = commentText.trim();
    if (!text) return;
    if (!IS_MOCK_MODE && !isSignedIn) {
      notify.info("signInToComment");
      return;
    }
    addComment.mutate(
      { contenu: text, parent_id: null },
      {
        onSuccess: () => {
          setCommentText("");
          notify.successMessage(t("commentAdded"));
          setShowAllComments(true);
        },
      }
    );
  }, [commentText, addComment, isSignedIn, t]);

  const visibleComments = showAllComments ? comments : comments.slice(0, 3);
  const totalCommentCount = comments.reduce((acc, c) => acc + 1 + (c.replies?.length ?? 0), 0);

  if (isLoading) {
    return <PlanDetailSkeleton />;
  }

  if (isError || !plan) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--color-bg-page)] px-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-text-primary)]/[0.05]">
          <MapPin className="h-7 w-7 text-[var(--color-primary)]" />
        </div>
        <h1 className="text-xl font-bold text-[var(--color-text-primary)]">{t("notFound")}</h1>
        <p className="text-center text-sm text-[var(--color-text-tertiary)]">{t("notFoundDesc")}</p>
        <button
          onClick={() => router.push(`/${locale}/plans`)}
          className="rounded-full bg-[var(--color-primary)] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)]"
        >
          {t("backToPlans")}
        </button>
      </div>
    );
  }

  const CategoryIcon = cat!.icon;
  const videoMedia = plan.media?.find((item) => item.type === "VIDEO");
  const playableVideoSrc = getPlayableVideoSource(videoMedia ?? { url: plan.video_url });
  const videoPosterSrc =
    getCloudinaryImageUrl(videoMedia?.posterUrl ?? plan.image_url, 1080) ??
    getCloudinaryVideoPoster(videoMedia?.url ?? plan.video_url) ??
    undefined;
  const isVideoProcessing = videoMedia?.processingStatus === "PROCESSING";
  const gallery =
    plan.images && plan.images.length > 0
      ? plan.images
      : plan.image_url
        ? [plan.image_url]
        : [];
  const safeSlideIdx = Math.min(slideIndex, Math.max(0, gallery.length - 1));
  const whatsappUrl = buildWhatsAppUrl(plan.whatsapp);
  const viewsCount = plan.views_count ?? 0;

  return (
    <div className="min-h-screen bg-[var(--color-bg-page)] pb-40 md:pb-24">
      {/* ═══ Minimal Sticky Header — blends directly into the page ═══ */}
      <header className="sticky top-[calc(var(--layout-topbar-height)+env(safe-area-inset-top))] z-30 bg-[var(--color-bg-page)]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={handleBackNavigation}
              className="interactive -ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-text-primary)]/[0.06]"
              aria-label="Retour"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <Link
              href={`/${locale}/search?q=${encodeURIComponent(cat!.label)}`}
              className="inline-flex min-w-0 items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold transition-colors hover:bg-[var(--color-text-primary)]/[0.05]"
              style={{ color: cat!.color }}
            >
              <CategoryIcon size={13} strokeWidth={2.4} />
              <span className="truncate">{cat!.label}</span>
            </Link>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowHeroMenu((v) => !v)}
              aria-expanded={showHeroMenu}
              aria-haspopup="menu"
              className="interactive -mr-2 flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-text-primary)]/[0.06]"
              aria-label="Plus d'options"
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>
            <AnimatePresence>
              {showHeroMenu && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowHeroMenu(false)} />
                  <m.div
                    role="menu"
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                    className="absolute top-11 right-0 z-20 w-52 rounded-2xl bg-[var(--surface-floating)] p-1.5 shadow-[var(--shadow-floating)]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(window.location.href);
                        notify.successMessage(t("linkCopied"));
                        setShowHeroMenu(false);
                      }}
                      className="interactive flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)] md:min-h-0"
                    >
                      <LinkIcon className="h-4 w-4 text-[var(--color-text-tertiary)]" />{" "}
                      {t("copyLink")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowHeroMenu(false);
                        handleOpenShare();
                      }}
                      className="interactive flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)] md:min-h-0"
                    >
                      <Share2 className="h-4 w-4 text-[var(--color-text-tertiary)]" /> {t("share")}
                    </button>
                    {isOwner ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditTitre(plan.titre);
                            setEditVille(plan.ville);
                            setEditCategoryId(plan.categorie_id || plan.category?.id || "");
                            setEditDesc(plan.description);
                            setShowHeroMenu(false);
                            setShowEditDialog(true);
                          }}
                          className="interactive flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)] md:min-h-0"
                        >
                          <Pencil className="h-4 w-4 text-[var(--color-text-tertiary)]" /> Modifier
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowHeroMenu(false);
                            setShowDeleteDialog(true);
                          }}
                          className="interactive flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--color-danger)] hover:bg-red-500/10 md:min-h-0"
                        >
                          <Trash2 className="h-4 w-4" /> Supprimer
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setShowHeroMenu(false);
                          if (!IS_MOCK_MODE && !isSignedIn) {
                            notify.info("signInToReport");
                            return;
                          }
                          setShowReport(true);
                        }}
                        className="interactive flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--color-danger)] hover:bg-red-500/10 md:min-h-0"
                      >
                        <Flag className="h-4 w-4" /> Signaler ce plan
                      </button>
                    )}
                  </m.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* ═══ Cardless Seamless Content Column ═══ */}
      <main className="mx-auto max-w-2xl px-4 pt-1 sm:px-6">
        {plan.status === "pending" && (
          <div className="mb-4 rounded-xl bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-700 dark:text-amber-300">
            {locale === "en"
              ? "This plan is pending moderation and is only visible to you for now."
              : "Ce plan est en attente de validation et n'est visible que par vous pour le moment."}
          </div>
        )}

        {/* 1. Integrated Media Stage — Edge-to-Edge Natural Fit, Zero Letterbox Bars */}
        {(playableVideoSrc || gallery.length > 0) && (
          <div
            onDoubleClick={handleDoubleTapLike}
            className="relative flex w-full items-center justify-center overflow-hidden rounded-2xl bg-[var(--color-text-primary)]/[0.03] select-none sm:rounded-3xl"
          >
            {playableVideoSrc ? (
              <>
                <m.div
                  layoutId={motionLevel === "off" ? undefined : `plan-media-${plan.id}`}
                  className="relative z-10 flex w-full items-center justify-center bg-black/90"
                >
                  <video
                    src={playableVideoSrc}
                    poster={videoPosterSrc}
                    controls
                    controlsList="nodownload noplaybackrate"
                    disablePictureInPicture
                    onContextMenu={(e) => e.preventDefault()}
                    playsInline
                    muted
                    preload="metadata"
                    className="max-h-[560px] w-full object-contain object-center"
                  />
                </m.div>
                {isOwner && isVideoProcessing && (
                  <span className="pointer-events-none absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-md">
                    <Clock className="h-3 w-3 animate-pulse" />
                    {locale === "en"
                      ? "Optimizing video…"
                      : "Vidéo en cours de traitement"}
                  </span>
                )}
              </>
            ) : (
              <>
                <m.div
                  layoutId={motionLevel === "off" ? undefined : `plan-media-${plan.id}`}
                  data-protect-media="true"
                  onContextMenu={(e) => e.preventDefault()}
                  className="relative z-10 w-full select-none"
                >
                  <Image
                    src={getCloudinaryImageUrl(gallery[safeSlideIdx], 1080)!}
                    alt={`${plan.titre} (${safeSlideIdx + 1}/${gallery.length})`}
                    width={1080}
                    height={720}
                    priority
                    draggable={false}
                    className="pointer-events-none h-auto max-h-[560px] w-full select-none object-cover object-center"
                    sizes="(max-width: 768px) 100vw, 672px"
                  />
                </m.div>
                {gallery.length > 1 && (
                  <>
                    <span className="pointer-events-none absolute top-3 right-3 z-20 rounded-full bg-black/45 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-md">
                      {safeSlideIdx + 1}/{gallery.length}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSlideIndex((i) => (i - 1 + gallery.length) % gallery.length);
                      }}
                      className="interactive absolute top-1/2 left-3 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md hover:bg-black/60"
                      aria-label="Image précédente"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSlideIndex((i) => (i + 1) % gallery.length);
                      }}
                      className="interactive absolute top-1/2 right-3 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md hover:bg-black/60"
                      aria-label="Image suivante"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                    <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-1 backdrop-blur-md">
                      {gallery.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSlideIndex(idx);
                          }}
                          className={cn(
                            "h-1.5 rounded-full transition-[width,background-color] duration-150",
                            idx === safeSlideIdx ? "w-4 bg-white" : "w-1.5 bg-white/50"
                          )}
                          aria-label={`Image ${idx + 1}`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </>
            )}

            <AnimatePresence>
              {showHeartBurst && (
                <motion.div
                  initial={{ scale: 0.3, opacity: 0 }}
                  animate={{ scale: 1.2, opacity: 1 }}
                  exit={{ scale: 1.6, opacity: 0 }}
                  transition={{ duration: 0.45 }}
                  className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
                >
                  <Zap className="h-24 w-24 fill-[var(--color-primary)] text-[var(--color-primary)] drop-shadow-2xl" />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* 2. Title & Lightweight Inline Metadata */}
        <div className="pt-5">
          <h1 className="text-2xl leading-tight font-bold tracking-tight text-[var(--color-text-primary)] sm:text-[28px]">
            {plan.titre}
          </h1>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--color-text-tertiary)]">
            <span className="inline-flex items-center gap-1 font-medium text-[var(--color-text-secondary)]">
              <MapPin size={13} className="text-[var(--color-primary)]" />
              {plan.ville}
            </span>
            <span aria-hidden="true">·</span>
            <span>{timeAgo(plan.created_at, timeT)}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Eye size={13} />
              {viewsCount} {locale === "en" ? "views" : "vues"}
            </span>
            {plan.is_featured && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[var(--color-primary)]">
                  {t("featured")}
                </span>
              </>
            )}
          </div>
        </div>

        {/* 3. Seamless Engagement Row */}
        <div className="mt-4 flex items-center justify-between border-y border-[var(--color-border)]/40 py-1.5">
          <button
            type="button"
            onClick={handleLike}
            aria-pressed={liked}
            className={cn(
              "interactive inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm",
              liked
                ? "text-[var(--color-primary)]"
                : "text-[var(--color-text-secondary)] hover:bg-[var(--color-text-primary)]/[0.04]"
            )}
          >
            <Zap size={17} className={liked ? "fill-[var(--color-primary)]" : ""} />
            <span className="tabular-nums">{likesCount}</span>
            <span className="hidden sm:inline">{t("favorite")}</span>
          </button>

          <button
            type="button"
            onClick={() => commentInputRef.current?.focus()}
            className="interactive inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-text-primary)]/[0.04] sm:text-sm"
          >
            <MessageCircle size={17} />
            <span className="tabular-nums">{totalCommentCount}</span>
            <span className="hidden sm:inline">{t("comments")}</span>
          </button>

          <button
            type="button"
            onClick={handleFavorite}
            aria-pressed={favorited}
            className={cn(
              "interactive inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm",
              favorited
                ? "text-[var(--color-primary)]"
                : "text-[var(--color-text-secondary)] hover:bg-[var(--color-text-primary)]/[0.04]"
            )}
          >
            <Bookmark size={17} className={favorited ? "fill-[var(--color-primary)]" : ""} />
            <span>{t("save")}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenShare}
            className="interactive inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-text-primary)]/[0.04] sm:text-sm"
          >
            <Share2 size={17} />
            {(plan.shares_count ?? 0) > 0 && (
              <span className="tabular-nums">{plan.shares_count}</span>
            )}
            <span className="hidden sm:inline">{t("share")}</span>
          </button>
        </div>

        {/* 4. Flowing Author Strip */}
        {plan.author && (
          <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)]/40 py-3.5">
            <Link
              href={`/${locale}/users/${plan.user_id}`}
              className="interactive-link flex min-w-0 items-center gap-3"
            >
              <Avatar src={plan.author.avatar_url} name={plan.author.nom} size={40} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--color-text-primary)]">
                  {plan.author.nom}
                </p>
                <p className="text-xs text-[var(--color-text-tertiary)]">{t("creator")}</p>
              </div>
            </Link>

            {!isOwner && (
              <button
                type="button"
                onClick={handleToggleFollow}
                disabled={followUser.isPending}
                aria-pressed={following}
                aria-busy={followUser.isPending || undefined}
                className={cn(
                  "interactive inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors",
                  following
                    ? "bg-[var(--color-text-primary)]/[0.06] text-[var(--color-text-secondary)] hover:bg-[var(--color-text-primary)]/[0.1]"
                    : "bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)]"
                )}
              >
                {followUser.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {following ? t("following") : t("follow")}
              </button>
            )}
          </div>
        )}

        {/* 5. Description & Understated Practical Details */}
        <div className="space-y-4 border-b border-[var(--color-border)]/40 py-5">
          <p className="whitespace-pre-line text-[15px] leading-[1.7] text-[var(--color-text-secondary)]">
            {plan.description}
          </p>

          {(plan.budget || whatsappUrl || (plan.latitude != null && plan.longitude != null)) && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {plan.budget && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-text-primary)]/[0.045] px-3.5 py-1.5 text-xs font-medium text-[var(--color-text-primary)]">
                  <Banknote className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                  {plan.budget}
                </span>
              )}
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="interactive inline-flex min-h-9 items-center gap-1.5 rounded-full bg-emerald-500/12 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/20 dark:text-emerald-300"
                >
                  <WhatsAppIcon className="h-3.5 w-3.5" />
                  <span>{locale === "en" ? "Contact on WhatsApp" : "Contacter sur WhatsApp"}</span>
                </a>
              )}
              {plan.latitude != null && plan.longitude != null && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${plan.latitude},${plan.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="interactive inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[var(--color-primary)]/[0.1] px-3.5 py-1.5 text-xs font-semibold text-[var(--color-primary)] transition-colors hover:bg-[var(--color-primary)]/[0.16]"
                >
                  <Navigation size={12} />
                  {t("getDirections")}
                </a>
              )}
            </div>
          )}
        </div>

        {/* 6. Seamless Comments Thread (No Boxed Bubbles) */}
        <section id="comments" className="pt-5 pb-6">
          <h2 className="mb-2 text-sm font-bold text-[var(--color-text-primary)]">
            {totalCommentCount} {t("comments")}
          </h2>

          {commentsLoading ? (
            <div className="divide-y divide-[var(--color-border)]/35">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex gap-3 py-3.5">
                  <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-[var(--color-text-primary)]/[0.06]" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-28 animate-pulse rounded bg-[var(--color-text-primary)]/[0.06]" />
                    <div className="h-4 w-4/5 animate-pulse rounded bg-[var(--color-text-primary)]/[0.05]" />
                  </div>
                </div>
              ))}
            </div>
          ) : comments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center text-[var(--color-text-tertiary)]">
              <MessageCircle size={28} className="mb-2 opacity-25" />
              <p className="text-sm font-medium text-[var(--color-text-secondary)]">
                {t("beFirst")}
              </p>
              <p className="mt-0.5 text-xs text-[var(--color-text-tertiary)]">
                {t("beFirstDesc")}
              </p>
            </div>
          ) : (
            <div>
              <div className="divide-y divide-[var(--color-border)]/35">
                <AnimatePresence>
                  {visibleComments.map((comment, i) => (
                    <motion.div
                      key={comment.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(i * 0.03, 0.15) }}
                    >
                      <CommentItem
                        comment={comment}
                        planId={planId}
                        locale={locale}
                        currentUserId={currentUser?.id}
                        currentUserAvatar={currentUserAvatar}
                        currentUserName={currentUserName}
                        isSignedIn={isSignedIn}
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>

              {comments.length > 3 && (
                <button
                  type="button"
                  onClick={() => setShowAllComments((s) => !s)}
                  className="interactive mt-2 flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full bg-[var(--color-text-primary)]/[0.045] py-2 text-xs font-semibold text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-text-primary)]/[0.08] hover:text-[var(--color-text-primary)]"
                >
                  {showAllComments ? (
                    <>
                      <ChevronUp size={15} />
                      {t("showLess")}
                    </>
                  ) : (
                    <>
                      <ChevronDown size={15} />
                      {t("showAll", { count: totalCommentCount })}
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </section>
      </main>

      {/* ═══ Fixed Blended Bottom Comment Composer ═══ */}
      <div className="fixed inset-x-0 bottom-[calc(var(--layout-bottom-bar-height)+env(safe-area-inset-bottom))] z-40 border-t border-[var(--color-border)]/40 bg-[var(--color-bg-page)]/85 backdrop-blur-xl md:bottom-0 md:left-[var(--layout-sidebar-width-compact)] min-[1280px]:left-[var(--layout-sidebar-width)]">
        <div className="mx-auto flex max-w-2xl items-center gap-2.5 px-4 py-2.5 sm:px-6">
          <Avatar src={currentUserAvatar} name={currentUserName} size={32} />
          <div className="flex flex-1 items-center gap-2 rounded-full bg-[var(--color-text-primary)]/[0.05] px-4 py-1.5 transition-colors focus-within:bg-[var(--color-text-primary)]/[0.08]">
            <input
              ref={commentInputRef}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSubmitComment()}
              placeholder={t("writeComment")}
              aria-label={t("writeComment")}
              className="min-h-8 flex-1 bg-transparent text-sm text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)]"
            />
            <button
              type="button"
              onClick={handleSubmitComment}
              disabled={!commentText.trim() || addComment.isPending}
              aria-busy={addComment.isPending || undefined}
              aria-label={locale === "en" ? "Send" : "Envoyer"}
              className={cn(
                "interactive flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors",
                commentText.trim()
                  ? "bg-[var(--color-primary)] text-white"
                  : "text-[var(--color-text-tertiary)]"
              )}
            >
              {addComment.isPending ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Send size={14} />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* SHARE SHEET MODAL */}
      <AnimatePresence>
        {showShare && plan && <ShareSheet plan={plan} onClose={() => setShowShare(false)} t={t} />}
      </AnimatePresence>

      {/* REPORT DIALOG */}
      <ReportPlanDialog planId={planId} open={showReport} onOpenChange={setShowReport} />

      {/* EDIT PLAN DIALOG */}
      <Dialog
        open={effectiveEditOpen}
        onOpenChange={(open) => {
          setShowEditDialog(open);
          if (!open) setDismissedQueryEdit(true);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Modifier le plan</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const nextTitre = (editTitre ?? plan.titre).trim();
              const nextVille = (editVille ?? plan.ville).trim();
              const nextDesc = (editDesc ?? plan.description).trim();
              const nextCat = editCategoryId ?? (plan.categorie_id || plan.category?.id || "");
              if (nextTitre.length < TITLE_MIN) {
                notify.error("titleTooShort", { params: { min: TITLE_MIN } });
                return;
              }
              if (nextDesc.length < DESCRIPTION_MIN) {
                notify.error("descriptionTooShort", { params: { min: DESCRIPTION_MIN } });
                return;
              }
              try {
                const rawMedia = editMediaOverride ?? plan.media ?? [];
                const effectiveMedia =
                  rawMedia.length > 0 ? sanitizePlanMediaForUpdate(rawMedia) : undefined;
                const activeMusic = editMusic === undefined ? plan.music : editMusic;
                await updatePlan.mutateAsync({
                  titre: nextTitre,
                  ville: nextVille,
                  description: nextDesc,
                  ...(nextCat ? { categoryIds: [nextCat] } : {}),
                  showInReels: editShowInReels ?? plan.show_in_reels ?? true,
                  ...(effectiveMedia ? { media: effectiveMedia } : {}),
                  ...(editMusic !== undefined
                    ? editMusic
                      ? {
                          musicTrackId: editMusic.trackId,
                          musicTitle: editMusic.title,
                          musicArtist: editMusic.artist,
                          musicArtworkUrl: editMusic.artworkUrl ?? null,
                          musicStartSec: editMusic.startSec ?? 0,
                          muteVideoAudio:
                            editMuteVideoAudio ?? editMusic.muteVideoAudio ?? Boolean(plan.video_url),
                        }
                      : {
                          musicTrackId: null,
                          musicTitle: null,
                          musicArtist: null,
                          musicArtworkUrl: null,
                          musicStartSec: 0,
                          muteVideoAudio: false,
                        }
                    : editMuteVideoAudio !== null && activeMusic
                      ? { muteVideoAudio: editMuteVideoAudio }
                      : {}),
                });
                setEditTitre(null);
                setEditVille(null);
                setEditCategoryId(null);
                setEditDesc(null);
                setEditMediaOverride(null);
                setEditShowInReels(null);
                setEditMusic(undefined);
                setEditMuteVideoAudio(null);
                setShowEditDialog(false);
                setDismissedQueryEdit(true);
              } catch {
                // Toast déjà géré par useUpdatePlan.onError
              }
            }}
            className="space-y-4"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--color-text-tertiary)]">
                Titre
              </label>
              <input
                value={editTitre ?? plan.titre}
                onChange={(e) => setEditTitre(e.target.value)}
                required
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-3.5 py-2 text-sm outline-none focus:border-[var(--color-border-strong)]"
              />
            </div>
            {categories.length > 0 && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--color-text-tertiary)]">
                  Catégorie
                </label>
                <select
                  value={editCategoryId ?? (plan.categorie_id || plan.category?.id || "")}
                  onChange={(e) => setEditCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-3.5 py-2 text-sm outline-none focus:border-[var(--color-border-strong)]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {getCategoryLabel(c, locale)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--color-text-tertiary)]">
                Ville
              </label>
              <input
                value={editVille ?? plan.ville}
                onChange={(e) => setEditVille(e.target.value)}
                required
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-3.5 py-2 text-sm outline-none focus:border-[var(--color-border-strong)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--color-text-tertiary)]">
                Description
              </label>
              <textarea
                value={editDesc ?? plan.description}
                onChange={(e) => setEditDesc(e.target.value)}
                rows={4}
                required
                className="w-full resize-none rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-3.5 py-2 text-sm outline-none focus:border-[var(--color-border-strong)]"
              />
            </div>
            {(editMediaOverride ?? plan.media)?.length ? (
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[var(--color-text-tertiary)]">
                  Médias (ordre conservé)
                </p>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {(editMediaOverride ?? plan.media ?? []).map((item, idx, arr) => (
                    <div
                      key={`${item.url}-${idx}`}
                      className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)]"
                    >
                      {item.type === "PHOTO" ? (
                        <Image
                          src={getCloudinaryImageUrl(item.url, 160) ?? item.url}
                          alt=""
                          fill
                          className="object-cover"
                          sizes="56px"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] font-bold text-[var(--color-primary)]">
                          VIDÉO
                        </div>
                      )}
                      <span className="absolute top-0.5 left-0.5 rounded bg-black/70 px-1 text-[9px] font-bold text-white">
                        {idx + 1}
                      </span>
                      {arr.length > 1 && item.type === "PHOTO" && idx > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const copy = [...arr];
                            const [moved] = copy.splice(idx, 1);
                            copy.splice(idx - 1, 0, moved);
                            setEditMediaOverride(copy.map((it, pos) => ({ ...it, position: pos })));
                          }}
                          className="absolute bottom-0.5 left-0.5 rounded bg-black/70 px-1 text-[9px] text-white"
                          aria-label="Monter"
                        >
                          ←
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            {(Boolean(plan.video_url) ||
              (plan.media?.filter((m) => m.type === "PHOTO").length ??
                plan.images?.length ??
                0) >= 2) && (
              <div className="space-y-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Music2 className="h-4 w-4 shrink-0 text-[var(--color-primary)]" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[var(--color-text-primary)]">
                        {(editMusic === undefined ? plan.music : editMusic)?.title ||
                          (locale === "en" ? "No music selected" : "Aucune musique")}
                      </p>
                      {(editMusic === undefined ? plan.music : editMusic) && (
                        <p className="truncate text-[11px] text-[var(--color-text-tertiary)]">
                          {(editMusic === undefined ? plan.music : editMusic)?.artist} ·{" "}
                          {(editMusic === undefined ? plan.music : editMusic)?.startSec ?? 0}s
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowEditMusicPicker(true)}
                    className="shrink-0 rounded-full bg-[var(--color-bg-card)] px-3 py-1 text-[11px] font-semibold text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-white"
                  >
                    {(editMusic === undefined ? plan.music : editMusic)
                      ? locale === "en"
                        ? "Change"
                        : "Changer"
                      : locale === "en"
                        ? "Add music"
                        : "Ajouter"}
                  </button>
                </div>

                {Boolean(plan.video_url) && (editMusic === undefined ? plan.music : editMusic) && (
                  <div className="flex items-center justify-between border-t border-[var(--color-border)]/60 pt-2">
                    <span className="text-[11px] font-medium text-[var(--color-text-secondary)]">
                      {locale === "en"
                        ? "Mute original video audio"
                        : "Couper le son original de la vidéo"}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={
                        editMuteVideoAudio ??
                        (editMusic === undefined ? plan.music : editMusic)?.muteVideoAudio ??
                        true
                      }
                      onClick={() =>
                        setEditMuteVideoAudio(
                          (prev) =>
                            !(
                              prev ??
                              (editMusic === undefined ? plan.music : editMusic)?.muteVideoAudio ??
                              true
                            )
                        )
                      }
                      className={cn(
                        "relative h-5 w-9 shrink-0 rounded-full transition-colors",
                        (editMuteVideoAudio ??
                          (editMusic === undefined ? plan.music : editMusic)?.muteVideoAudio ??
                          true)
                          ? "bg-[var(--color-primary)]"
                          : "bg-[var(--color-border-strong)]"
                      )}
                    >
                      <span
                        className={cn(
                          "block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform",
                          (editMuteVideoAudio ??
                            (editMusic === undefined ? plan.music : editMusic)?.muteVideoAudio ??
                            true)
                            ? "translate-x-4.5"
                            : "translate-x-1"
                        )}
                      />
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-3.5 py-2.5">
              <span className="text-xs font-semibold text-[var(--color-text-primary)]">
                Afficher dans les Reels
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={editShowInReels ?? plan.show_in_reels ?? true}
                onClick={() =>
                  setEditShowInReels((prev) => !(prev ?? plan.show_in_reels ?? true))
                }
                className={cn(
                  "relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors",
                  (editShowInReels ?? plan.show_in_reels ?? true)
                    ? "bg-[var(--color-primary)]"
                    : "bg-[var(--color-border-strong)]"
                )}
              >
                <span
                  className={cn(
                    "block h-4 w-4 rounded-full bg-white shadow-sm transition-transform",
                    (editShowInReels ?? plan.show_in_reels ?? true)
                      ? "translate-x-6"
                      : "translate-x-1"
                  )}
                />
              </button>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setShowEditDialog(false);
                  setDismissedQueryEdit(true);
                }}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={updatePlan.isPending}>
                {updatePlan.isPending ? "Enregistrement..." : "Enregistrer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* EDIT MUSIC PICKER */}
      <MusicPickerSheet
        open={showEditMusicPicker}
        onOpenChange={setShowEditMusicPicker}
        value={(editMusic === undefined ? plan.music : editMusic) ?? null}
        onSelect={(music) => {
          setEditMusic(music);
          if (music && plan.video_url) {
            setEditMuteVideoAudio(music.muteVideoAudio ?? true);
          } else if (!music) {
            setEditMuteVideoAudio(false);
          }
        }}
      />

      {/* DELETE CONFIRMATION DIALOG */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Supprimer ce plan ?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Cette action est irréversible. Le plan et ses commentaires seront définitivement
            supprimés.
          </p>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setShowDeleteDialog(false)}>
              Annuler
            </Button>
            <Button
              type="button"
              disabled={deletePlan.isPending}
              onClick={async () => {
                try {
                  await deletePlan.mutateAsync(plan.id);
                  setShowDeleteDialog(false);
                  router.replace(`/${locale}/plans`);
                } catch {
                  // Toast déjà géré par useDeletePlan.onError
                }
              }}
              className="bg-[var(--color-danger)] text-white hover:brightness-90"
            >
              {deletePlan.isPending ? "Suppression..." : "Supprimer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function PlanDetailPage() {
  return (
    <Suspense fallback={<PlanDetailSkeleton />}>
      <PlanDetailContent />
    </Suspense>
  );
}
