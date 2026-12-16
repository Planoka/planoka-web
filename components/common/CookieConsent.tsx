"use client";

import { useState, useEffect } from "react";
import { useLocale } from "next-intl";
import { m, AnimatePresence } from "motion/react";
import { Cookie, Settings, X, Check, Shield, BarChart3, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { dur, spring, useMotionLevel } from "@/lib/motion";

type CookiePrefs = {
  essential: boolean;
  analytics: boolean;
  marketing: boolean;
  personalization: boolean;
};

const COOKIE_CATEGORIES = [
  { key: "essential" as const, icon: Shield, required: true, color: "#059669" },
  { key: "analytics" as const, icon: BarChart3, required: false, color: "#2563EB" },
  { key: "marketing" as const, icon: Target, required: false, color: "#DC2626" },
  { key: "personalization" as const, icon: Settings, required: false, color: "#7C3AED" },
] as const;

function parseCookiePrefs(value: string | null): CookiePrefs | null {
  if (!value) return null;

  try {
    const parsed: unknown = JSON.parse(value);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("analytics" in parsed) ||
      !("marketing" in parsed) ||
      !("personalization" in parsed) ||
      typeof parsed.analytics !== "boolean" ||
      typeof parsed.marketing !== "boolean" ||
      typeof parsed.personalization !== "boolean"
    ) {
      return null;
    }

    return {
      essential: true,
      analytics: parsed.analytics,
      marketing: parsed.marketing,
      personalization: parsed.personalization,
    };
  } catch {
    return null;
  }
}

const COPY = {
  fr: {
    title: "Préférences de cookies",
    desc: "Nous utilisons des cookies pour améliorer votre expérience.",
    required: "REQUIS",
    customize: "Personnaliser",
    hide: "Masquer",
    save: "Enregistrer",
    acceptAll: "Tout accepter",
    rejectOptional: "Refuser les optionnels",
    cats: {
      essential: { label: "Essentiels", desc: "Nécessaires au fonctionnement" },
      analytics: { label: "Analytiques", desc: "Mesure d'audience anonyme" },
      marketing: { label: "Marketing", desc: "Publicités personnalisées" },
      personalization: { label: "Personnalisation", desc: "Contenus adaptés à vos goûts" },
    },
  },
  en: {
    title: "Cookie preferences",
    desc: "We use cookies to improve your experience on Planoka.",
    required: "REQUIRED",
    customize: "Customize",
    hide: "Hide",
    save: "Save",
    acceptAll: "Accept all",
    rejectOptional: "Reject optional",
    cats: {
      essential: { label: "Essential", desc: "Necessary for core functionality" },
      analytics: { label: "Analytics", desc: "Anonymous usage measurement" },
      marketing: { label: "Marketing", desc: "Personalized promotions" },
      personalization: { label: "Personalization", desc: "Content tailored to your interests" },
    },
  },
};

export function CookieConsent() {
  const locale = useLocale();
  const reduceMotion = useMotionLevel() === "off";
  const copy = locale === "en" ? COPY.en : COPY.fr;
  const [showBanner, setShowBanner] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [prefs, setPrefs] = useState<CookiePrefs>({
    essential: true,
    analytics: false,
    marketing: false,
    personalization: false,
  });

  useEffect(() => {
    const openPreferences = () => {
      const saved = parseCookiePrefs(localStorage.getItem("planoka-cookies"));
      if (saved) setPrefs(saved);
      setShowDetails(true);
      setShowBanner(true);
    };

    window.addEventListener("planoka:open-cookie-preferences", openPreferences);
    const saved = parseCookiePrefs(localStorage.getItem("planoka-cookies"));
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (!saved) {
      timer = setTimeout(() => setShowBanner(true), 1500);
    }

    return () => {
      window.removeEventListener("planoka:open-cookie-preferences", openPreferences);
      if (timer) clearTimeout(timer);
    };
  }, []);

  const handleAcceptAll = () => {
    const next = { essential: true, analytics: true, marketing: true, personalization: true };
    setPrefs(next);
    localStorage.setItem("planoka-cookies", JSON.stringify(next));
    setShowBanner(false);
    setShowDetails(false);
  };

  const handleSavePrefs = () => {
    localStorage.setItem("planoka-cookies", JSON.stringify(prefs));
    setShowBanner(false);
    setShowDetails(false);
  };

  const handleRejectOptional = () => {
    const next = { essential: true, analytics: false, marketing: false, personalization: false };
    setPrefs(next);
    localStorage.setItem("planoka-cookies", JSON.stringify(next));
    setShowBanner(false);
    setShowDetails(false);
  };

  return (
    <AnimatePresence>
      {showBanner && (
        <>
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? dur.micro : dur.base }}
            className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-sm"
          />

          <m.div
            initial={{ opacity: 0, y: reduceMotion ? 0 : 100, scale: reduceMotion ? 1 : 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: reduceMotion ? 0 : 100, scale: reduceMotion ? 1 : 0.95 }}
            transition={reduceMotion ? { duration: dur.micro } : spring.soft}
            className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] left-4 z-[101] mx-auto max-w-lg sm:right-auto sm:bottom-4 sm:left-4"
          >
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-5 shadow-2xl">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-primary-hover)]">
                  <Cookie className="h-5 w-5 text-white" />
                </div>
                <div className="flex-1">
                  <h3 className="text-base font-bold text-[var(--color-text-primary)]">
                    {copy.title}
                  </h3>
                  <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{copy.desc}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0"
                  onClick={handleRejectOptional}
                  aria-label={copy.rejectOptional}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <AnimatePresence>
                {showDetails && (
                  <m.div
                    initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                    transition={{ duration: reduceMotion ? dur.micro : 0.3 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-4 space-y-3">
                      {COOKIE_CATEGORIES.map((cat) => (
                        <div
                          key={cat.key}
                          className="flex items-center gap-3 rounded-xl border border-[var(--color-border)] p-3"
                        >
                          <div
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                            style={{ backgroundColor: `${cat.color}15` }}
                          >
                            <cat.icon className="h-4 w-4" style={{ color: cat.color }} />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-[var(--color-text-primary)]">
                                {copy.cats[cat.key].label}
                              </span>
                              {cat.required && (
                                <span className="rounded-full bg-[var(--color-success)]/10 px-2 py-0.5 text-[10px] font-bold text-[var(--color-success)]">
                                  {copy.required}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-[var(--color-text-tertiary)]">
                              {copy.cats[cat.key].desc}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={cat.required}
                            onClick={() => {
                              if (!cat.required) {
                                setPrefs((p) => ({ ...p, [cat.key]: !p[cat.key] }));
                              }
                            }}
                            className={cn(
                              "relative h-6 w-11 rounded-full transition-colors",
                              prefs[cat.key]
                                ? "bg-[var(--color-primary)]"
                                : "bg-[var(--color-bg-surface)]",
                              cat.required && "cursor-not-allowed opacity-60"
                            )}
                          >
                            <m.div
                              animate={{ x: prefs[cat.key] ? 20 : 2 }}
                              transition={reduceMotion ? { duration: 0 } : spring.soft}
                              className="absolute top-1 left-0.5 h-4 w-4 rounded-full bg-white shadow-sm"
                            />
                          </button>
                        </div>
                      ))}
                    </div>
                  </m.div>
                )}
              </AnimatePresence>

              <div className="mt-4 flex flex-col gap-2">
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 rounded-xl"
                    onClick={() => setShowDetails(!showDetails)}
                  >
                    <Settings className="mr-1.5 h-3.5 w-3.5" />
                    {showDetails ? copy.hide : copy.customize}
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1 rounded-xl bg-[var(--color-primary)] text-white hover:brightness-90"
                    onClick={showDetails ? handleSavePrefs : handleAcceptAll}
                  >
                    <Check className="mr-1.5 h-3.5 w-3.5" />
                    {showDetails ? copy.save : copy.acceptAll}
                  </Button>
                </div>
                {!showDetails && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs text-[var(--color-text-tertiary)]"
                    onClick={handleRejectOptional}
                  >
                    {copy.rejectOptional}
                  </Button>
                )}
              </div>
            </div>
          </m.div>
        </>
      )}
    </AnimatePresence>
  );
}
