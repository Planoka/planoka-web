"use client";

import Image from "next/image";
import Link from "next/link";
import { RefreshCw, Home } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const locale = useLocale();
  const t = useTranslations("error");

  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center px-6 py-10 text-center">
      <div className="relative mb-4 h-40 w-40 sm:h-44 sm:w-44">
        <Image
          src="/images/mascot-introuvable.png"
          alt="Planoka"
          fill
          sizes="(max-width: 640px) 160px, 176px"
          className="object-contain drop-shadow-lg"
          priority
        />
      </div>
      <h1 className="text-2xl font-bold text-[var(--color-text-primary)]">{t("title")}</h1>
      <p className="mt-2 max-w-sm text-sm text-[var(--color-text-secondary)] sm:text-base">
        {t("description")}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button
          onClick={reset}
          className="gap-2 rounded-full bg-[var(--color-primary)] px-6 text-white hover:brightness-90"
        >
          <RefreshCw className="h-4 w-4" />
          {t("retry")}
        </Button>
        <Button asChild variant="outline" className="gap-2 rounded-full px-6">
          <Link href={`/${locale}/plans`}>
            <Home className="h-4 w-4" />
            {t("backHome")}
          </Link>
        </Button>
      </div>
    </div>
  );
}
