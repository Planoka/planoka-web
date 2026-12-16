"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { m } from "motion/react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Menu,
  Search,
  X,
} from "lucide-react";
import { CategoryPills } from "@/components/feed/CategoryPills";
import { PlanCard } from "@/components/plans/PlanCard";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { PwaInstallSection } from "@/components/landing/PwaInstallSection";
import { LandingPhoneDemo } from "@/components/landing/LandingPhoneDemo";
import {
  AnimatedWords,
  LandingFloat,
  LandingReveal,
} from "@/components/landing/LandingMotion";
import { useFeed } from "@/hooks/useFeed";
import { usePlans } from "@/hooks/usePlans";
import { dur, ease, spring, useMotionLevel } from "@/lib/motion";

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
  const { isSignedIn } = useUser();
  const motionLevel = useMotionLevel();
  const reduceMotion = motionLevel === "off";
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [heroSearch, setHeroSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [headerVisible, setHeaderVisible] = useState(true);
  const [activeSection, setActiveSection] = useState("decouvrir");
  const [showStickyCta, setShowStickyCta] = useState(false);
  const [openFaq, setOpenFaq] = useState<string | null>("free");

  const { data: allPlans = [] } = usePlans(null, 24);
  const { data: feedPlans = [] } = useFeed();

  const featuredPlans = useMemo(() => {
    if (feedPlans.length > 0) return feedPlans.slice(0, 6);
    const featured = allPlans.filter((plan) => plan.is_featured);
    return (featured.length > 0 ? featured : allPlans).slice(0, 6);
  }, [feedPlans, allPlans]);

  const filteredPlans = useMemo(() => {
    const plans = selectedCategory
      ? allPlans.filter(
          (plan) =>
            plan.categorie_id === selectedCategory ||
            plan.category?.id === selectedCategory ||
            plan.category?.slug === selectedCategory ||
            plan.categories?.some((category) => category.id === selectedCategory)
        )
      : allPlans;
    return plans.slice(0, 3);
  }, [selectedCategory, allPlans]);

  const openAppHref = isSignedIn ? `/${locale}/plans` : `/${locale}/sign-up`;

  useEffect(() => {
    let previousY = window.scrollY;
    let frame = 0;
    const handleScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        const currentY = window.scrollY;
        setScrolled(currentY > 24);
        if (Math.abs(currentY - previousY) > 5) {
          setHeaderVisible(currentY < 96 || currentY < previousY);
          previousY = currentY;
        }
        frame = 0;
      });
    };
    window.addEventListener("scroll", handleScroll, { passive: true });

    const hero = document.getElementById("landing-hero");
    const installer = document.getElementById("installer");
    let heroPast = false;
    let inInstaller = false;
    const syncCta = () => setShowStickyCta(heroPast && !inInstaller);
    const heroObserver = hero
      ? new IntersectionObserver(([entry]) => {
          heroPast = !entry.isIntersecting && entry.boundingClientRect.top < 0;
          syncCta();
        })
      : null;
    const installerObserver = installer
      ? new IntersectionObserver(([entry]) => {
          inInstaller = entry.isIntersecting;
          syncCta();
        })
      : null;
    if (hero) heroObserver?.observe(hero);
    if (installer) installerObserver?.observe(installer);

    const sections = navigation
      .map((item) => document.getElementById(item.id))
      .filter((section): section is HTMLElement => section !== null);
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) setActiveSection(visible.target.id);
      },
      { rootMargin: "-20% 0px -65% 0px", threshold: [0, 0.2, 0.5] }
    );
    sections.forEach((section) => sectionObserver.observe(section));

    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (frame) window.cancelAnimationFrame(frame);
      heroObserver?.disconnect();
      installerObserver?.disconnect();
      sectionObserver.disconnect();
    };
  }, []);

  const changeLocale = (nextLocale: "fr" | "en") => {
    const pathWithoutLocale = pathname.replace(new RegExp(`^/${locale}(?=/|$)`), "") || "/";
    router.push(`/${nextLocale}${pathWithoutLocale}`);
  };

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = heroSearch.trim();
    router.push(query ? `/${locale}/plans?q=${encodeURIComponent(query)}` : `/${locale}/plans`);
  };

  return (
    <div
      id="top"
      className="min-h-screen bg-[var(--color-bg-page)] [&_button]:!rounded-[50%]"
    >
      <m.header
        animate={{
          y: reduceMotion || headerVisible ? 0 : "-100%",
          scale: !reduceMotion && scrolled ? 0.985 : 1,
        }}
        transition={{ duration: reduceMotion ? dur.micro : dur.base, ease: ease.standard }}
        className={`sticky top-0 origin-top z-50 border-b border-[var(--color-border)] bg-[var(--color-bg-card)]/95 pt-[env(safe-area-inset-top)] ${
          scrolled ? "shadow-sm backdrop-blur-md" : ""
        }`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:h-[72px] lg:px-8">
          <Link href="#top" aria-label="Planoka — accueil" className="shrink-0">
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
                className="relative py-2 text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
              >
                {rt(`navigation.${item.key}`)}
                {activeSection === item.id && (
                  <m.span
                    layoutId={reduceMotion ? undefined : "landing-nav-indicator"}
                    className="absolute inset-x-0 -bottom-1 h-0.5 bg-[var(--color-primary)]"
                    transition={reduceMotion ? { duration: dur.micro } : spring.soft}
                  />
                )}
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
                  className={`px-2 py-1 text-xs font-semibold uppercase ${
                    locale === language
                      ? "text-[var(--color-primary)]"
                      : "text-[var(--color-text-tertiary)]"
                  }`}
                >
                  {language}
                </button>
              ))}
            </div>
            <ThemeToggle />
            <Link
              href={`/${locale}/sign-in`}
              className="text-sm font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
            >
              {navT("signIn")}
            </Link>
            <Link
              href={openAppHref}
              className="inline-flex min-h-10 items-center gap-2 rounded-[50%] bg-[var(--color-primary)] px-5 text-sm font-semibold text-white hover:brightness-95"
            >
              {rt("openPlanoka")}
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle />
            <Link
              href={openAppHref}
              className="inline-flex min-h-10 items-center rounded-[50%] bg-[var(--color-primary)] px-4 text-sm font-semibold text-white"
            >
              {rt("openShort")}
            </Link>
            <button
              type="button"
              aria-label={menuOpen ? rt("closeMenu") : rt("openMenu")}
              aria-expanded={menuOpen}
              aria-controls="landing-mobile-menu"
              onClick={() => setMenuOpen((open) => !open)}
              className="flex h-10 w-10 items-center justify-center text-[var(--color-text-primary)]"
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
            <div className="mx-auto flex max-w-7xl flex-col">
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
                      className={`text-xs font-semibold uppercase ${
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
      </m.header>

      <main className="pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-0">
        <section id="landing-hero" className="border-b border-[var(--color-border)]">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[0.9fr_1.1fr] lg:px-8 lg:py-24">
            <div>
              <p className="text-sm font-semibold text-[var(--color-primary)]">
                {rt("heroEyebrow")}
              </p>
              <LandingFloat className="mt-4" distance={4} duration={6.5}>
                <h1
                  aria-label={`${rt("heroTitle")} ${rt("heroHighlight")}`}
                  className="landing-display max-w-2xl text-balance text-4xl font-bold leading-[1.08] tracking-tight text-[var(--color-text-primary)] sm:text-5xl lg:text-6xl"
                >
                  <AnimatedWords text={rt("heroTitle")} delay={0.12} />
                  {" "}
                  <AnimatedWords
                    text={rt("heroHighlight")}
                    delay={0.32}
                    className="text-[var(--color-primary)]"
                  />
                </h1>
              </LandingFloat>
              <p className="mt-5 max-w-xl text-base leading-7 text-[var(--color-text-secondary)] sm:text-lg">
                {rt("heroDescription")}
              </p>

              <form
                onSubmit={handleSearch}
                className="mt-8 flex max-w-xl items-center py-2"
              >
                <Search className="h-5 w-5 shrink-0 text-[var(--color-text-tertiary)]" />
                <input
                  value={heroSearch}
                  onChange={(event) => setHeroSearch(event.target.value)}
                  aria-label={t("heroSearchPlaceholder")}
                  placeholder={t("heroSearchPlaceholder")}
                  className="landing-search-input min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)]"
                />
                <Button
                  type="submit"
                  size="icon"
                  aria-label={rt("searchButton")}
                  className="h-10 w-10 shrink-0 rounded-[50%] bg-[var(--color-primary)] text-white"
                >
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link
                  href={openAppHref}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[50%] bg-[var(--color-primary)] px-6 font-semibold text-white hover:brightness-95"
                >
                  {rt("openPlanoka")}
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
                <a
                  href="#installer"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[50%] border border-[var(--color-border-strong)] px-6 font-semibold text-[var(--color-text-primary)] hover:border-[var(--color-primary)]"
                >
                  <ArrowDown className="h-4 w-4" />
                  {rt("installApp")}
                </a>
              </div>
              <m.p
                initial={false}
                animate={{ opacity: 1 }}
                transition={{ duration: reduceMotion ? dur.micro : 0.5, delay: 0.55 }}
                className="mt-4 text-xs text-[var(--color-text-tertiary)] sm:text-sm"
              >
                {rt("heroFootnote")}
              </m.p>
            </div>

            <m.div
              initial={false}
              animate={{ opacity: 1, scale: 1 }}
              transition={reduceMotion ? { duration: dur.micro } : { ...spring.soft, delay: 0.18 }}
              className="landing-hero-visual relative"
            >
              <LandingFloat className="relative">
                <LandingPhoneDemo plans={featuredPlans} locale={locale} />
              </LandingFloat>
            </m.div>
          </div>

          <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-text-tertiary)]">
              {rt("categoriesLabel")}
            </p>
            <CategoryPills
              selected={selectedCategory}
              onSelect={setSelectedCategory}
              marquee
            />
          </div>
        </section>

        <section id="decouvrir" className="scroll-mt-24 py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <LandingReveal className="grid items-end gap-6 md:grid-cols-[1fr_auto]">
              <div className="max-w-2xl">
                <p className="text-sm font-semibold text-[var(--color-primary)]">
                  {rt("discoverEyebrow")}
                </p>
                <h2 className="landing-display mt-3 text-3xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">
                  {rt("discoverTitle")}{" "}
                  <span className="text-[var(--color-primary)]">{rt("discoverHighlight")}</span>
                </h2>
                <p className="mt-4 leading-7 text-[var(--color-text-secondary)]">
                  {rt("discoverDescription")}
                </p>
              </div>
              <Link
                href={`/${locale}/plans`}
                className="inline-flex min-h-11 items-center gap-2 rounded-[50%] border-b border-[var(--color-text-primary)] text-sm font-semibold text-[var(--color-text-primary)]"
              >
                {rt("viewAllPlans")}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </LandingReveal>

            <LandingReveal id="plans-grid" className="mt-8 scroll-mt-24" delay={0.08}>
              {filteredPlans.length > 0 ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredPlans.map((plan) => (
                    <PlanCard key={plan.id} plan={plan} />
                  ))}
                </div>
              ) : (
                <div className="border-y border-[var(--color-border)] py-14 text-center">
                  <p className="font-semibold text-[var(--color-text-primary)]">
                    {rt("noPlansTitle")}
                  </p>
                  <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                    {rt("noPlansDescription")}
                  </p>
                </div>
              )}
            </LandingReveal>
          </div>
        </section>

        <section className="border-y border-[var(--color-border)] py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <LandingReveal className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
              <div>
                <p className="text-sm font-semibold text-[var(--color-primary)]">
                  {rt("features.aroundEyebrow")}
                </p>
                <h2 className="landing-display mt-3 text-3xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">
                  {rt("features.aroundTitle")}{" "}
                  <span className="text-[var(--color-primary)]">
                    {rt("features.aroundHighlight")}
                  </span>
                </h2>
                <p className="mt-4 leading-7 text-[var(--color-text-secondary)]">
                  {rt("features.aroundDescription")}
                </p>
              </div>
              <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2">
                {[
                  ["mapTitle", "mapDescription", "openMap", `/${locale}/explore`],
                  ["previewTitle", "previewDescription", "seePlans", `/${locale}/plans`],
                  ["saveTitle", "saveDescription", "myFavorites", `/${locale}/profile/favorites`],
                ].map(([title, description, link, href], index) => (
                  <LandingFloat
                    key={title}
                    className="h-full"
                    distance={3}
                    duration={6.5 + index * 0.7}
                    delay={index * 0.45}
                  >
                    <div className="h-full border-t border-[var(--color-border)] pt-5">
                      <h3 className="text-xl font-bold text-[var(--color-text-primary)]">
                        {rt(`features.${title}`)}
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">
                        {rt(`features.${description}`)}
                      </p>
                      <Link
                        href={href}
                        className="mt-4 inline-flex items-center gap-2 rounded-[50%] text-sm font-semibold text-[var(--color-primary)]"
                      >
                        {rt(link)}
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </LandingFloat>
                ))}
              </div>
            </LandingReveal>
          </div>
        </section>

        <section
          id="pour-les-pros"
          className="scroll-mt-24 bg-[var(--color-primary)] py-16 text-white sm:py-20"
        >
          <LandingReveal className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-[1fr_auto] lg:items-end lg:px-8">
            <div>
              <p className="text-sm font-semibold text-white/75">{rt("prosEyebrow")}</p>
              <h2 className="landing-display mt-3 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
                {rt("prosTitle")}
              </h2>
              <p className="mt-4 max-w-2xl leading-7 text-white/85">
                {rt("prosDescription")}
              </p>
            </div>
            <Link
              href={`/${locale}/plans/new`}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[50%] border border-white px-6 font-semibold text-white hover:bg-white hover:text-[var(--color-primary)]"
            >
              {rt("publishPlan")}
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </LandingReveal>
        </section>

        <section
          id="comment-ca-marche"
          className="scroll-mt-24 border-b border-[var(--color-border)] py-16 sm:py-24"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <LandingReveal>
              <p className="text-sm font-semibold text-[var(--color-primary)]">
                {rt("stepsEyebrow")}
              </p>
              <h2 className="landing-display mt-3 text-3xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">
                {rt("stepsTitle")}
              </h2>
            </LandingReveal>
            <LandingReveal className="mt-10 grid gap-8 md:grid-cols-3">
              {["chooseCity", "discoverNearby", "goAndShare"].map((key, index) => (
                <div key={key} className="border-t border-[var(--color-border)] pt-5">
                  <span className="text-sm font-semibold text-[var(--color-primary)]">
                    0{index + 1}
                  </span>
                  <h3 className="mt-3 text-xl font-bold text-[var(--color-text-primary)]">
                    {rt(`steps.${key}`)}
                  </h3>
                </div>
              ))}
            </LandingReveal>
          </div>
        </section>

        <PwaInstallSection />

        <section id="faq" className="scroll-mt-24 py-16 sm:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <LandingReveal>
              <p className="text-sm font-semibold text-[var(--color-primary)]">
                {rt("faqEyebrow")}
              </p>
              <h2 className="landing-display mt-3 text-3xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">
                {rt("faqTitle")}{" "}
                <span className="text-[var(--color-primary)]">{rt("faqHighlight")}</span>
              </h2>
            </LandingReveal>
            <div className="mt-8 border-t border-[var(--color-border)]">
              {faqItems.map((item) => {
                const isOpen = openFaq === item;
                return (
                <div key={item} className="border-b border-[var(--color-border)] py-5">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : item)}
                    className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-4 text-left font-semibold text-[var(--color-text-primary)]"
                  >
                    {rt(`faq.items.${item}.question`)}
                    <ChevronDown className={`h-5 w-5 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  <m.div
                    initial={false}
                    animate={{ height: isOpen ? "auto" : 0, opacity: isOpen ? 1 : 0 }}
                    transition={{
                      duration: reduceMotion ? 0 : dur.base,
                      ease: ease.standard,
                    }}
                    className="overflow-hidden"
                    aria-hidden={!isOpen}
                  >
                    <p className="max-w-2xl pt-3 text-sm leading-7 text-[var(--color-text-secondary)]">
                      {rt(`faq.items.${item}.answer`)}
                    </p>
                  </m.div>
                </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="border-t border-[var(--color-border)] py-16 sm:py-20">
          <LandingReveal className="mx-auto max-w-4xl px-4 text-center sm:px-6">
            <h2 className="landing-display text-balance text-3xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">
              {rt("finalTitle")}{" "}
              <span className="text-[var(--color-primary)]">{rt("finalHighlight")}</span>
            </h2>
            <p className="mt-4 text-[var(--color-text-secondary)]">{rt("finalDescription")}</p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href={openAppHref}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[50%] bg-[var(--color-primary)] px-6 font-semibold text-white"
              >
                {rt("openPlanoka")}
                <ArrowUpRight className="h-4 w-4" />
              </Link>
              <a
                href="#installer"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[50%] border border-[var(--color-border-strong)] px-6 font-semibold text-[var(--color-text-primary)]"
              >
                {rt("installApp")}
                <ArrowDown className="h-4 w-4" />
              </a>
            </div>
          </LandingReveal>
        </section>
      </main>

      <footer className="border-t border-[var(--color-border)] pb-24 pt-10 md:pb-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-[1fr_auto]">
            <div className="max-w-md">
              <Image
                src="/icons/logo.png"
                alt="Planoka"
                width={128}
                height={40}
                className="h-8 w-auto"
              />
              <p className="mt-4 text-sm leading-6 text-[var(--color-text-secondary)]">
                {rt("footerDescription")}
              </p>
              <a
                href="mailto:bonjour@planoka.cm"
                className="mt-3 inline-block text-sm font-semibold text-[var(--color-primary)]"
              >
                bonjour@planoka.cm
              </a>
            </div>
            <nav aria-label={rt("footerLinksLabel")} className="flex flex-wrap gap-x-6 gap-y-3">
              <a href="#decouvrir" className="text-sm text-[var(--color-text-secondary)]">
                {rt("navigation.discover")}
              </a>
              <a href="#pour-les-pros" className="text-sm text-[var(--color-text-secondary)]">
                {rt("navigation.forPros")}
              </a>
              <a href="#faq" className="text-sm text-[var(--color-text-secondary)]">
                {rt("navigation.faq")}
              </a>
              <Link href={`/${locale}/privacy`} className="text-sm text-[var(--color-text-secondary)]">
                {rt("privacy")}
              </Link>
              <Link href={`/${locale}/terms`} className="text-sm text-[var(--color-text-secondary)]">
                {rt("terms")}
              </Link>
            </nav>
          </div>
          <p className="mt-8 border-t border-[var(--color-border)] pt-5 text-xs text-[var(--color-text-tertiary)]">
            © 2026 Planoka. {rt("copyright")}
          </p>
        </div>
      </footer>

      <m.div
        initial={false}
        animate={{
          y: reduceMotion || showStickyCta ? 0 : "110%",
          opacity: showStickyCta ? 1 : 0,
        }}
        transition={{ duration: reduceMotion ? dur.micro : dur.base, ease: ease.standard }}
        aria-hidden={!showStickyCta}
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 border-t border-[var(--color-border)] bg-[var(--color-bg-card)] px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3"
      >
        <div className="mx-auto flex max-w-lg gap-2">
          <Link
            tabIndex={showStickyCta ? 0 : -1}
            href={openAppHref}
            className="pointer-events-auto inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[50%] bg-[var(--color-primary)] px-4 text-sm font-semibold text-white"
          >
            {rt("openPlanoka")}
            <ArrowUpRight className="h-4 w-4" />
          </Link>
          <a
            tabIndex={showStickyCta ? 0 : -1}
            href="#installer"
            className="pointer-events-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-[50%] border border-[var(--color-border-strong)] px-4 text-sm font-semibold text-[var(--color-text-primary)]"
          >
            {rt("installShort")}
            <ArrowDown className="h-4 w-4" />
          </a>
        </div>
      </m.div>
    </div>
  );
}
