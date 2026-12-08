"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { RefreshCw, Home } from "lucide-react";
import { Button } from "@/components/ui/button";

const emptySubscribe = () => () => {};

function getClientLocale(): "fr" | "en" {
  if (typeof window === "undefined") return "fr";
  if (window.location.pathname.startsWith("/en")) return "en";
  if (window.location.pathname.startsWith("/fr")) return "fr";
  return window.navigator.language?.toLowerCase().startsWith("en") ? "en" : "fr";
}

const COPY = {
  fr: {
    title: "Oups, un petit imprévu !",
    description:
      "La page n’a pas pu s’afficher correctement. Rechargez-la pour continuer votre navigation.",
    reload: "Recharger",
    home: "Retour à l’accueil",
  },
  en: {
    title: "Oops, something went wrong!",
    description:
      "The page could not load properly. Please reload it to continue browsing.",
    reload: "Reload page",
    home: "Back to home",
  },
} as const;

const CHUNK_RETRY_KEY = "planoka_chunk_reload_ts";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const locale = useSyncExternalStore<"fr" | "en">(emptySubscribe, getClientLocale, () => "fr");
  const copy = COPY[locale];

  useEffect(() => {
    console.error("[Planoka GlobalError]", error);

    // Synchronise le thème actif
    try {
      const theme = localStorage.getItem("theme") || "system";
      const isDark =
        theme === "dark" ||
        (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.classList.toggle("dark", isDark);
    } catch {
      // Ignorer stockage indisponible
    }

    // Auto-récupération transparente en cas de ChunkLoadError après déploiement/rebuild
    const msg = `${error?.name ?? ""} ${error?.message ?? ""}`;
    const isChunkError =
      /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module/i.test(msg);
    if (isChunkError) {
      try {
        const lastRetry = Number(sessionStorage.getItem(CHUNK_RETRY_KEY) || "0");
        if (Date.now() - lastRetry > 15_000) {
          sessionStorage.setItem(CHUNK_RETRY_KEY, String(Date.now()));
          window.location.reload();
        }
      } catch {
        // Ignorer sessionStorage indisponible
      }
    }
  }, [error]);

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col bg-[#F5F0E8] text-[#0F0F0F] dark:bg-[#0A0A0A] dark:text-[#F0F0F0]">
        <header className="flex h-16 items-center border-b border-[#E8E8E8] bg-white/90 px-6 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/90">
          <Link href={`/${locale}`} className="flex items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/logo.png"
              alt="Planoka"
              width={90}
              height={32}
              style={{ width: 90, height: "auto" }}
            />
          </Link>
        </header>

        <main className="flex flex-1 items-center justify-center px-6 py-10">
          <div className="flex max-w-md flex-col items-center text-center">
            <div className="mb-4 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/mascot-introuvable.png"
                alt="Planoka"
                width={176}
                height={176}
                className="h-40 w-40 object-contain drop-shadow-lg sm:h-44 sm:w-44"
              />
            </div>

            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{copy.title}</h1>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#3D3D3D] dark:text-[#A8A8A8] sm:text-base">
              {copy.description}
            </p>

            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Button
                onClick={() => {
                  reset();
                  if (typeof window !== "undefined") {
                    window.location.reload();
                  }
                }}
                className="gap-2 rounded-full bg-[#E8610A] px-6 text-white hover:brightness-90"
              >
                <RefreshCw className="h-4 w-4" />
                {copy.reload}
              </Button>
              <Button asChild variant="outline" className="gap-2 rounded-full px-6">
                <Link href={`/${locale}`}>
                  <Home className="h-4 w-4" />
                  {copy.home}
                </Link>
              </Button>
            </div>
          </div>
        </main>

        <footer className="border-t border-[#E8E8E8] bg-white py-5 text-center text-xs text-[#6B6B6B] dark:border-[#2A2A2A] dark:bg-[#1A1A1A]">
          &copy; {new Date().getFullYear()} Planoka
        </footer>
      </body>
    </html>
  );
}
