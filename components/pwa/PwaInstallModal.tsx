"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { m } from "motion/react";
import {
  ArrowDown,
  Check,
  Copy,
  ExternalLink,
  PlusSquare,
  Share,
  Smartphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import { dur, ease, useMotionLevel } from "@/lib/motion";
import { notify } from "@/lib/notify";
import type { PwaInstallModalMode } from "@/hooks/usePwaInstall";

interface PwaInstallModalProps {
  mode: PwaInstallModalMode;
  inAppName?: string | null;
  onOpenChange: (open: boolean) => void;
}

export function PwaInstallModal({ mode, inAppName, onOpenChange }: PwaInstallModalProps) {
  const t = useTranslations("pwa");
  const reduced = useMotionLevel() === "off";
  const [copied, setCopied] = useState(false);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      notify.success("linkCopied");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify.error("linkCopyFailed");
    }
  };

  return (
    <ResponsiveDialog open={mode !== null} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="sm:max-w-md">
        {mode === "ios" && (
          <>
            <ResponsiveDialogHeader>
              <ResponsiveDialogTitle className="flex items-center gap-2">
                <Smartphone className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
                {t("iosModalTitle")}
              </ResponsiveDialogTitle>
              <ResponsiveDialogDescription>{t("iosModalSubtitle")}</ResponsiveDialogDescription>
            </ResponsiveDialogHeader>

            <ol className="space-y-3 py-1">
              {[
                {
                  icon: Share,
                  title: t("iosStep1Title"),
                  desc: t("iosStep1Desc"),
                },
                {
                  icon: PlusSquare,
                  title: t("iosStep2Title"),
                  desc: t("iosStep2Desc"),
                },
                {
                  icon: Check,
                  title: t("iosStep3Title"),
                  desc: t("iosStep3Desc"),
                },
              ].map((step, index) => {
                const Icon = step.icon;
                return (
                  <m.li
                    key={step.title}
                    initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                    animate={{
                      opacity: 1,
                      y: 0,
                      transition: {
                        delay: reduced ? 0 : index * 0.08,
                        duration: reduced ? dur.reduced : dur.base,
                        ease: ease.standard,
                      },
                    }}
                    className="flex items-start gap-3 rounded-2xl bg-[var(--color-bg-surface)] p-3.5"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                        {index + 1}. {step.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                        {step.desc}
                      </p>
                    </div>
                  </m.li>
                );
              })}
            </ol>

            <div className="flex flex-col items-center gap-1 pt-1 text-center">
              <p className="text-[11px] text-[var(--color-text-tertiary)]">
                {t("iosOpenInSafariHint")}
              </p>
              {!reduced && (
                <m.div
                  animate={{ y: [0, 5, 0] }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
                  className="text-[var(--color-primary)]"
                  aria-hidden="true"
                >
                  <ArrowDown className="h-5 w-5" />
                </m.div>
              )}
            </div>

            <ResponsiveDialogFooter>
              <Button type="button" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
                {t("gotIt")}
              </Button>
            </ResponsiveDialogFooter>
          </>
        )}

        {mode === "in-app" && (
          <>
            <ResponsiveDialogHeader>
              <ResponsiveDialogTitle className="flex items-center gap-2">
                <ExternalLink className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
                {t("inAppTitle")}
              </ResponsiveDialogTitle>
              <ResponsiveDialogDescription>
                {t("inAppDesc", { app: inAppName || t("inAppFallbackApp") })}
              </ResponsiveDialogDescription>
            </ResponsiveDialogHeader>

            <ResponsiveDialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                {t("dismiss")}
              </Button>
              <Button type="button" onClick={handleCopyLink} className="gap-2">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {t("copyLink")}
              </Button>
            </ResponsiveDialogFooter>
          </>
        )}

        {mode === "browser-menu" && (
          <>
            <ResponsiveDialogHeader>
              <ResponsiveDialogTitle>{t("browserMenuTitle")}</ResponsiveDialogTitle>
              <ResponsiveDialogDescription>{t("browserMenuDesc")}</ResponsiveDialogDescription>
            </ResponsiveDialogHeader>

            <ResponsiveDialogFooter>
              <Button type="button" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
                {t("gotIt")}
              </Button>
            </ResponsiveDialogFooter>
          </>
        )}
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
