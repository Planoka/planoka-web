"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, m } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useSafeAuth } from "@/components/providers/ClerkBridge";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Clapperboard,
  Download,
  MapPin,
  Menu,
  PlusCircle,
  Search,
  X,
} from "lucide-react";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { PwaInstallModal } from "@/components/pwa/PwaInstallModal";
import { CategoryPills } from "@/components/feed/CategoryPills";
import { PlanCard } from "@/components/plans/PlanCard";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { PwaInstallSection } from "@/components/landing/PwaInstallSection";
import { usePlans } from "@/hooks/usePlans";
import { setLocaleCookie } from "@/lib/locale-cookie";
import { dur, ease, exitDur, useMotionLevel } from "@/lib/motion";

const navigation = [
  { id: "decouvrir", key: "discover" },
  { id: "comment-ca-marche", key: "howItWorks" },
  { id: "pour-les-pros", key: "forPros" },
  { id: "faq", key: "faq" },
] as const;

const faqItems = ["free", "install", "publish", "cities", "report", "privacy"] as const;

export function LandingPageClient() {
  const t = useTranslations("landing");
  const rt = useTranslations("landing.redesign");
  const navT = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { isSignedIn } = useSafeAuth();

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [heroSearch, setHeroSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [openFaq, setOpenFaq] = useState<string | null>("free");
  const reduced = useMotionLevel() === "off";
  const { isInstalled, inAppName, modalMode, setModalMode, install } = usePwaInstall();
  const pwaT = useTranslations("pwa");

  const { data: allPlans = [] } = usePlans(null, 12);

  const filteredPlans = useMemo(() => {
    const plans = selectedCategory
      ? allPlans.filter(
          (plan) =>
            plan.categorie_id === selectedCategory ||
            plan.category_ids?.includes(selectedCategory) ||
            plan.category?.id === selectedCategory ||
            plan.category?.slug === selectedCategory ||
            plan.categories?.some((category) => category.id === selectedCategory)
        )
      : allPlans;
    return plans.slice(0, 6);
  }, [selectedCategory, allPlans]);

  const openAppHref = isSignedIn ? `/${locale}/plans` : `/${locale}/sign-up`;
  const isEn = locale === "en";

  const pillars = isEn
    ? [
        {
          icon: MapPin,
          title: "Interactive local map",
          description: "Find restaurants, events, outings, and services pinned around your city.",
        },
        {
          icon: Clapperboard,
          title: "Real photos & Reels",
          description: "Browse authentic community photos and short videos before you go.",
        },
        {
          icon: PlusCircle,
          title: "Share in seconds",
          description: "Post your favorite spots with photos or video and help others discover them.",
        },
      ]
    : [
        {
          icon: MapPin,
          title: "Carte locale interactive",
          description: "Repérez en un coup d'œil les restaurants, sorties et services autour de vous.",
        },
        {
          icon: Clapperboard,
          title: "Photos & Reels authentiques",
          description: "Consultez les avis visuels et vidéos partagés par la communauté avant de sortir.",
        },
        {
          icon: PlusCircle,
          title: "Partagez vos bons plans",
          description: "Publiez vos meilleures adresses avec photos ou vidéo et géolocalisation.",
        },
      ];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const changeLocale = (nextLocale: "fr" | "en") => {
    setLocaleCookie(nextLocale);
    const pathWithoutLocale = pathname.replace(new RegExp(`^/${locale}(?=/|$)`), "") || "/";
    router.push(`/${nextLocale}${pathWithoutLocale}`);
  };

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = heroSearch.trim();
    router.push(query ? `/${locale}/plans?q=${encodeURIComponent(query)}` : `/${locale}/plans`);
  };

  return (
    <div id="top" className="min-h-screen bg-[var(--color-bg-page)]">
      {/* ═══ HEADER ÉPURÉ ═══ */}
      <header
        className={`sticky top-0 z-50 border-b border-[var(--color-border)] bg-[var(--color-bg-card)]/95 pt-[env(safe-area-inset-top)] backdrop-blur-md transition-shadow ${
          scrolled ? "shadow-sm" : ""
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="#top" aria-label="Planoka" className="shrink-0">
            <Image
              src="/icons/logo.png"
              alt="Planoka"
              width={128}
              height={40}
              priority
              className="h-8 w-auto sm:h-9"
            />
          </Link>

          <nav aria-label={rt("navigationLabel")} className="hidden items-center gap-7 lg:flex">
            {navigation.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="interactive-link py-2 text-sm font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
              >
                {rt(`navigation.${item.key}`)}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            <div className="flex items-center gap-1" role="group" aria-label={rt("languageLabel")}>
              {(["fr", "en"] as const).map((language) => (
                <button
                  key={language}
                  type="button"
                  aria-pressed={locale === language}
                  onClick={() => changeLocale(language)}
                  className={`interactive rounded-md px-2 py-1 text-xs font-semibold uppercase ${
                    locale === language
                      ? "text-[var(--color-primary)]"
                      : "text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  {language}
                </button>
              ))}
            </div>
            <ThemeToggle />
            <Link
              href={`/${locale}/sign-in`}
              className="interactive-link px-2 py-2 text-sm font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
            >
              {navT("signIn")}
            </Link>
            {isInstalled ? (
              <Link
                href={openAppHref}
                className="interactive inline-flex h-10 items-center gap-2 rounded-full bg-[var(--color-primary)] px-5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)]"
              >
                {pwaT("openPlanoka")}
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => void install()}
                className="interactive inline-flex h-10 items-center gap-2 rounded-full bg-[var(--color-primary)] px-5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                {pwaT("installButton")}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle />
            {isInstalled ? (
              <Link
                href={openAppHref}
                className="interactive inline-flex min-h-11 items-center rounded-full bg-[var(--color-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)]"
              >
                {pwaT("openPlanoka")}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => void install()}
                className="interactive inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--color-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {pwaT("installButton")}
              </button>
            )}
            <button
              type="button"
              aria-label={menuOpen ? rt("closeMenu") : rt("openMenu")}
              aria-expanded={menuOpen}
              aria-controls="landing-mobile-menu"
              onClick={() => setMenuOpen((open) => !open)}
              className="interactive flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav
            id="landing-mobile-menu"
            aria-label={rt("navigationLabel")}
            className="border-t border-[var(--color-border)] bg-[var(--color-bg-card)] px-4 py-4 lg:hidden"
          >
            <div className="mx-auto flex max-w-6xl flex-col">
              {navigation.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={() => setMenuOpen(false)}
                  className="border-b border-[var(--color-border)] py-3 text-sm text-[var(--color-text-secondary)]"
                >
                  {rt(`navigation.${item.key}`)}
                </a>
              ))}
              <div className="flex items-center justify-between pt-4">
                <div className="flex gap-3">
                  {(["fr", "en"] as const).map((language) => (
                    <button
                      key={language}
                      type="button"
                      aria-pressed={locale === language}
                      onClick={() => {
                        changeLocale(language);
                        setMenuOpen(false);
                      }}
                      className={`interactive min-h-11 min-w-11 rounded-md px-2 text-xs font-semibold uppercase ${
                        locale === language
                          ? "text-[var(--color-primary)]"
                          : "text-[var(--color-text-tertiary)]"
                      }`}
                    >
                      {language}
                    </button>
                  ))}
                </div>
                <Link
                  href={`/${locale}/sign-in`}
                  onClick={() => setMenuOpen(false)}
                  className="text-sm font-semibold text-[var(--color-text-primary)]"
                >
                  {navT("signIn")}
                </Link>
              </div>
            </div>
          </nav>
        )}
      </header>

      <main>
        {/* ═══ HERO CLAIR ET DIRECT ═══ */}
        <section className="border-b border-[var(--color-border)]">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1.05fr_0.95fr] lg:px-8 lg:py-20">
            <div>
              <p className="text-sm font-semibold text-[var(--color-primary)]">
                {rt("heroEyebrow")}
              </p>
              <h1 className="mt-3 max-w-xl text-balance text-3xl font-bold leading-tight tracking-tight text-[var(--color-text-primary)] sm:text-5xl">
                {rt("heroTitle")}{" "}
                <span className="text-[var(--color-primary)]">{rt("heroHighlight")}</span>
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--color-text-secondary)] sm:text-lg">
                {rt("heroDescription")}
              </p>

              <form
                onSubmit={handleSearch}
                className="mt-7 flex max-w-lg items-center rounded-full border border-[var(--color-border)] bg-[var(--color-bg-card)] py-1.5 pr-1.5 pl-4 shadow-xs"
              >
                <Search className="h-4 w-4 shrink-0 text-[var(--color-text-tertiary)]" />
                <input
                  value={heroSearch}
                  onChange={(event) => setHeroSearch(event.target.value)}
                  aria-label={t("heroSearchPlaceholder")}
                  placeholder={t("heroSearchPlaceholder")}
                  className="min-w-0 flex-1 bg-transparent px-3 py-1.5 text-sm text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)]"
                />
                <Button
                  type="submit"
                  size="icon"
                  aria-label={rt("searchButton")}
                  className="h-9 w-9 shrink-0 rounded-full bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)]"
                >
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Link
                  href={openAppHref}
                  className="interactive inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--color-primary)] px-6 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)]"
                >
                  {isInstalled ? pwaT("openPlanoka") : rt("openPlanoka")}
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
                {!isInstalled && (
                  <button
                    type="button"
                    onClick={() => void install()}
                    className="interactive inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[var(--color-border-strong)] bg-[var(--color-bg-card)] px-6 text-sm font-semibold text-[var(--color-text-primary)] hover:border-[var(--color-primary)]"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    {pwaT("installButton")}
                  </button>
                )}
              </div>
              <p className="mt-4 text-xs text-[var(--color-text-tertiary)] sm:text-sm">
                {rt("heroFootnote")}
              </p>
            </div>

            {/* ── Ce que permet Planoka concrètement ── */}
            <div className="space-y-3">
              {pillars.map(({ icon: Icon, title, description }) => (
                <div
                  key={title}
                  className="flex items-start gap-4 rounded-2xl bg-[var(--surface-elevated)] p-5 shadow-[var(--shadow-surface)]"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[var(--color-text-primary)]">{title}</h2>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                      {description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ═══ PLANS RÉELS DE LA COMMUNAUTÉ ═══ */}
        <section id="decouvrir" className="scroll-mt-24 py-14 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <p className="text-sm font-semibold text-[var(--color-primary)]">
                  {rt("discoverEyebrow")}
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-3xl">
                  {rt("discoverTitle")}{" "}
                  <span className="text-[var(--color-primary)]">{rt("discoverHighlight")}</span>
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)] sm:text-base">
                  {rt("discoverDescription")}
                </p>
              </div>
              <Link
                href={`/${locale}/plans`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-primary)] hover:underline"
              >
                {rt("viewAllPlans")}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-6">
              <CategoryPills selected={selectedCategory} onSelect={setSelectedCategory} />
            </div>

            <div className="mt-8">
              {filteredPlans.length > 0 ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredPlans.map((plan) => (
                    <PlanCard key={plan.id} plan={plan} />
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl bg-[var(--surface-elevated)] py-12 text-center shadow-[var(--shadow-surface)]">
                  <p className="font-semibold text-[var(--color-text-primary)]">
                    {rt("noPlansTitle")}
                  </p>
                  <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                    {rt("noPlansDescription")}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ═══ COMMENT ÇA MARCHE ═══ */}
        <section
          id="comment-ca-marche"
          className="scroll-mt-24 border-y border-[var(--color-border)] bg-[var(--color-bg-card)] py-14 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <p className="text-sm font-semibold text-[var(--color-primary)]">
              {rt("stepsEyebrow")}
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-3xl">
              {rt("stepsTitle")}
            </h2>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {["chooseCity", "discoverNearby", "goAndShare"].map((key, index) => (
                <div
                  key={key}
                  className="rounded-2xl bg-[var(--surface-elevated)] p-6 shadow-[var(--shadow-surface)]"
                >
                  <span className="text-sm font-bold text-[var(--color-primary)]">
                    0{index + 1}
                  </span>
                  <h3 className="mt-2 text-lg font-bold text-[var(--color-text-primary)]">
                    {rt(`steps.${key}`)}
                  </h3>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ═══ PUBLIER UN PLAN / PROS ═══ */}
        <section id="pour-les-pros" className="scroll-mt-24 bg-[var(--color-primary)] py-14 text-white sm:py-16">
          <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 sm:px-6 lg:flex-row lg:items-center lg:px-8">
            <div>
              <p className="text-sm font-semibold text-white/80">{rt("prosEyebrow")}</p>
              <h2 className="mt-2 max-w-2xl text-2xl font-bold tracking-tight sm:text-3xl">
                {rt("prosTitle")}
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/90 sm:text-base">
                {rt("prosDescription")}
              </p>
            </div>
            <Link
              href={`/${locale}/plans/new`}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-white px-6 text-sm font-semibold text-white transition-colors hover:bg-white hover:text-[var(--color-primary)]"
            >
              {rt("publishPlan")}
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        <PwaInstallSection />

        {/* ═══ FAQ ═══ */}
        <section id="faq" className="scroll-mt-24 py-14 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <p className="text-sm font-semibold text-[var(--color-primary)]">{rt("faqEyebrow")}</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-3xl">
              {rt("faqTitle")}{" "}
              <span className="text-[var(--color-primary)]">{rt("faqHighlight")}</span>
            </h2>
            <div className="mt-8 border-t border-[var(--color-border)]">
              {faqItems.map((item) => {
                const isOpen = openFaq === item;
                return (
                  <div key={item} className="border-b border-[var(--color-border)] py-4">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? null : item)}
                      className="interactive flex min-h-11 w-full items-center justify-between gap-4 text-left text-sm font-semibold text-[var(--color-text-primary)] sm:text-base"
                    >
                      {rt(`faq.items.${item}.question`)}
                      <ChevronDown
                        className={`h-5 w-5 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <m.div
                          initial={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                          animate={
                            reduced
                              ? { opacity: 1, transition: { duration: dur.reduced } }
                              : { opacity: 1, height: "auto", transition: { duration: 0.22, ease: ease.standard } }
                          }
                          exit={
                            reduced
                              ? { opacity: 0, transition: { duration: dur.reduced } }
                              : { opacity: 0, height: 0, transition: { duration: exitDur(0.22), ease: ease.standard } }
                          }
                          className="overflow-hidden"
                        >
                          <p className="max-w-2xl pt-2.5 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                            {rt(`faq.items.${item}.answer`)}
                          </p>
                        </m.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--color-border)] py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-[1fr_auto]">
            <div className="max-w-md">
              <Image
                src="/icons/logo.png"
                alt="Planoka"
                width={128}
                height={40}
                className="h-8 w-auto"
              />
              <p className="mt-3 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                {rt("footerDescription")}
              </p>
              <a
                href="mailto:support@planoka.app"
                className="mt-2 inline-block text-sm font-semibold text-[var(--color-primary)]"
              >
                support@planoka.app
              </a>
            </div>
            <nav aria-label={rt("footerLinksLabel")} className="flex flex-wrap gap-x-6 gap-y-3">
              <a href="#decouvrir" className="text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]">
                {rt("navigation.discover")}
              </a>
              <a href="#pour-les-pros" className="text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]">
                {rt("navigation.forPros")}
              </a>
              <a href="#faq" className="text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]">
                {rt("navigation.faq")}
              </a>
              <Link href={`/${locale}/privacy`} className="interactive-link text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]">
                {rt("privacy")}
              </Link>
              <Link href={`/${locale}/terms`} className="interactive-link text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]">
                {rt("terms")}
              </Link>
              <Link href={`/${locale}/community-rules`} className="interactive-link text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]">
                {locale === "en" ? "Community Rules" : "Règles de la communauté"}
              </Link>
            </nav>
          </div>
          <p className="mt-8 border-t border-[var(--color-border)] pt-5 text-xs text-[var(--color-text-tertiary)]">
            © {new Date().getFullYear()} Planoka. {rt("copyright")}
          </p>
        </div>
      </footer>
      <PwaInstallModal
        mode={modalMode}
        inAppName={inAppName}
        onOpenChange={(open) => {
          if (!open) setModalMode(null);
        }}
      />
    </div>
  );
}
