"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { WifiOff, RefreshCw, Heart } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { useStore } from "@/store/useStore";

export default function OfflinePage() {
  const locale = useLocale();
  const t = useTranslations("offline");
  const favorites = useStore((s) => s.favorites);

  const handleRetry = () => {
    window.location.reload();
  };

  return (
    <div className="flex min-h-[calc(100dvh-140px)] flex-col items-center justify-center px-4 py-12 text-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25 }}
        className="max-w-md space-y-6"
      >
        <div className="relative mx-auto h-44 w-44 sm:h-52 sm:w-52">
          <Image
            src="/images/mascot-offline.png"
            alt="Planoka Offline"
            fill
            className="object-contain"
            priority
          />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-[var(--color-primary-light)] px-3 py-1 text-xs font-semibold text-[var(--color-primary)]">
            <WifiOff className="h-3.5 w-3.5" />
            <span>{t("badge")}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-3xl">
            {t("title")}
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)] sm:text-base">
            {t("description")}
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button
            onClick={handleRetry}
            className="flex items-center gap-2 rounded-full bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)]"
          >
            <RefreshCw className="h-4 w-4" />
            <span>{t("retry")}</span>
          </Button>

          {favorites.length > 0 && (
            <Button
              asChild
              variant="outline"
              className="flex items-center gap-2 rounded-full border-[var(--color-border-strong)]"
            >
              <Link href={`/${locale}/profile/favorites`}>
                <Heart className="h-4 w-4 text-[var(--color-primary)]" />
                <span>{t("viewFavorites", { count: favorites.length })}</span>
              </Link>
            </Button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
