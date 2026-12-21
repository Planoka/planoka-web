"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { useTranslations, useLocale } from "next-intl";
import { useAuth } from "@clerk/nextjs";
import { m, AnimatePresence } from "motion/react";
import { X, MessageCircle, Send, Trash2, Reply, Loader2, ChevronDown, ChevronUp } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { fr, enUS } from "date-fns/locale";
import { notify } from "@/lib/notify";
import { IS_MOCK_MODE } from "@/lib/api";
import { useComments, useAddComment, useDeleteComment } from "@/hooks/useComments";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import type { Plan } from "@/types";
import { dur, ease, spring, useMotionLevel } from "@/lib/motion";

interface DiscoverCommentsSheetProps {
  plan: Plan | null;
  onClose: () => void;
}

export function DiscoverCommentsSheet({ plan, onClose }: DiscoverCommentsSheetProps) {
  const t = useTranslations("explore");
  const detailT = useTranslations("plan.detail");
  const locale = useLocale();
  const dateLocale = locale === "fr" ? fr : enUS;
  const reduceMotion = useMotionLevel() === "off";
  const { isSignedIn } = useAuth();
  const { data: currentUser } = useCurrentUser();
  const planId = plan?.id ?? "";
  const { data: comments = [], isLoading: commentsLoading } = useComments(planId);
  const addComment = useAddComment(planId);
  const deleteComment = useDeleteComment(planId);
  const [newCommentText, setNewCommentText] = useState("");
  const [replyingTo, setReplyingTo] = useState<{ id: string; nom: string } | null>(null);
  const [expandedReplies, setExpandedReplies] = useState<Record<string, boolean>>({});
  const commentInputRef = useRef<HTMLInputElement>(null);

  const totalCount = comments.reduce((acc, c) => acc + 1 + (c.replies?.length ?? 0), 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newCommentText.trim();
    if (!text || !planId) return;
    if (!IS_MOCK_MODE && !isSignedIn) {
      notify.info("signInToComment");
      return;
    }

    const parentId = replyingTo?.id ?? null;
    addComment.mutate(
      { contenu: text, parent_id: parentId },
      {
        onSuccess: () => {
          setNewCommentText("");
          setReplyingTo(null);
          if (parentId) {
            setExpandedReplies((prev) => ({ ...prev, [parentId]: true }));
          }
        },
      }
    );
  };

  const content = (
    <AnimatePresence>
      {plan && (
        <>
          {/* Backdrop overlay */}
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? dur.micro : dur.base }}
            onClick={onClose}
            className="fixed inset-0 z-[2000] bg-black/60 backdrop-blur-sm"
            aria-hidden="true"
          />

          {/* Bottom Sheet */}
          <m.div
            initial={{ y: reduceMotion ? 0 : "100%", opacity: reduceMotion ? 0 : 1 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { y: "100%" }}
            transition={reduceMotion ? { duration: dur.micro, ease: ease.standard } : spring.soft}
            className="fixed inset-x-0 bottom-0 z-[2001] flex max-h-[85dvh] min-h-[50dvh] flex-col rounded-t-[32px] bg-[var(--color-bg-card)] shadow-2xl md:left-1/2 md:w-[500px] md:-translate-x-1/2"
            role="dialog"
            aria-modal="true"
            aria-labelledby="comments-title"
          >
            {/* Header */}
            <div className="relative flex items-center justify-center border-b border-[var(--color-border)] p-4">
              <h2 id="comments-title" className="text-lg font-bold text-[var(--color-text-primary)]">
                {totalCount} {t("comments")}
              </h2>
              <button
                onClick={onClose}
                className="absolute right-4 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Comments List */}
            <div className="flex-1 space-y-4 overflow-y-auto p-4 pb-24">
              {commentsLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex gap-3">
                      <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-[var(--color-border)]" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 w-28 animate-pulse rounded bg-[var(--color-border)]" />
                        <div className="h-10 w-full animate-pulse rounded-xl bg-[var(--color-border)]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : comments.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center text-[var(--color-text-tertiary)]">
                  <MessageCircle size={40} className="mb-3 opacity-20" />
                  <p>Soyez le premier à commenter !</p>
                </div>
              ) : (
                comments.map((comment) => (
                  <div key={comment.id} className="space-y-2.5">
                    <div className="flex gap-3">
                      <Link
                        href={`/${locale}/users/${comment.user_id}`}
                        className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full bg-[var(--color-bg-surface)]"
                      >
                        {comment.author?.avatar_url ? (
                          <Image
                            src={comment.author.avatar_url}
                            alt=""
                            fill
                            sizes="40px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center font-bold text-[var(--color-text-secondary)]">
                            {comment.author?.nom?.charAt(0) || "U"}
                          </div>
                        )}
                      </Link>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/${locale}/users/${comment.user_id}`}
                            className="text-sm font-bold text-[var(--color-text-primary)] hover:underline"
                          >
                            {comment.author?.nom ?? "Anonyme"}
                          </Link>
                          <span className="text-xs text-[var(--color-text-tertiary)]">
                            {formatDistanceToNow(new Date(comment.created_at), {
                              addSuffix: true,
                              locale: dateLocale,
                            })}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setReplyingTo({
                                id: comment.id,
                                nom: comment.author?.nom ?? "Anonyme",
                              });
                              commentInputRef.current?.focus();
                            }}
                            className="ml-auto text-xs font-semibold text-[var(--color-text-tertiary)] hover:text-[var(--color-primary)]"
                            aria-label="Répondre"
                          >
                            <Reply size={13} />
                          </button>
                          {currentUser?.id && comment.user_id === currentUser.id && (
                            <button
                              type="button"
                              onClick={() => deleteComment.mutate(comment.id)}
                              className="text-[var(--color-text-tertiary)] hover:text-[var(--color-danger)]"
                              aria-label="Supprimer"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                          {comment.contenu}
                        </p>
                      </div>
                    </div>

                    {/* Nested replies (collapsible) */}
                    {comment.replies && comment.replies.length > 0 && (
                      <div className="ml-12 space-y-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedReplies((prev) => ({
                              ...prev,
                              [comment.id]: !prev[comment.id],
                            }))
                          }
                          aria-expanded={Boolean(expandedReplies[comment.id])}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)] transition-opacity hover:opacity-80"
                        >
                          {expandedReplies[comment.id] ? (
                            <>
                              <ChevronUp size={13} />
                              {detailT("hideReplies")}
                            </>
                          ) : (
                            <>
                              <ChevronDown size={13} />
                              {detailT("viewReplies", { count: comment.replies.length })}
                            </>
                          )}
                        </button>

                        {expandedReplies[comment.id] && (
                          <div className="space-y-2 border-l-2 border-[var(--color-border)] pl-3">
                            {comment.replies.map((reply) => (
                              <div key={reply.id} className="flex gap-2.5">
                                <Link
                                  href={`/${locale}/users/${reply.user_id}`}
                                  className="relative h-7 w-7 shrink-0 overflow-hidden rounded-full bg-[var(--color-bg-surface)]"
                                >
                                  {reply.author?.avatar_url ? (
                                    <Image
                                      src={reply.author.avatar_url}
                                      alt=""
                                      fill
                                      sizes="28px"
                                      className="object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center text-xs font-bold text-[var(--color-text-secondary)]">
                                      {reply.author?.nom?.charAt(0) || "U"}
                                    </div>
                                  )}
                                </Link>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2">
                                    <Link
                                      href={`/${locale}/users/${reply.user_id}`}
                                      className="text-xs font-bold text-[var(--color-text-primary)] hover:underline"
                                    >
                                      {reply.author?.nom ?? "Anonyme"}
                                    </Link>
                                    {currentUser?.id && reply.user_id === currentUser.id && (
                                      <button
                                        type="button"
                                        onClick={() => deleteComment.mutate(reply.id)}
                                        className="ml-auto text-[var(--color-text-tertiary)] hover:text-[var(--color-danger)]"
                                        aria-label="Supprimer"
                                      >
                                        <Trash2 size={12} />
                                      </button>
                                    )}
                                  </div>
                                  <p className="text-xs text-[var(--color-text-secondary)]">
                                    {reply.contenu}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Input Footer */}
            <div className="absolute bottom-0 left-0 right-0 border-t border-[var(--color-border)] bg-[var(--color-bg-card)] px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              {replyingTo && (
                <div className="mb-2 flex items-center justify-between text-xs text-[var(--color-text-secondary)]">
                  <span>Réponse à {replyingTo.nom}</span>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    className="font-semibold text-[var(--color-primary)]"
                  >
                    Annuler
                  </button>
                </div>
              )}
              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <input
                  ref={commentInputRef}
                  type="text"
                  placeholder={
                    replyingTo ? `Répondre à ${replyingTo.nom}...` : "Ajouter un commentaire..."
                  }
                  value={newCommentText}
                  onChange={(e) => setNewCommentText(e.target.value)}
                  className="flex-1 rounded-full border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-4 py-2 text-sm text-[var(--color-text-primary)] outline-none focus:border-[var(--color-border-strong)]"
                />
                <button
                  type="submit"
                  disabled={!newCommentText.trim() || addComment.isPending}
                  className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--color-primary)] text-white transition-transform active:scale-90 disabled:opacity-50"
                >
                  {addComment.isPending ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Send size={16} className="ml-0.5" />
                  )}
                </button>
              </form>
            </div>
          </m.div>
        </>
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return null;
  return createPortal(content, document.body);
}
