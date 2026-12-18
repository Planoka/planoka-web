import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, Compass, MapPin, ShieldCheck } from "lucide-react";

export const planokaClerkAppearance = {
  layout: {
    unsafe_disableDevelopmentModeWarnings: true,
  },
  variables: {
    colorPrimary: "#e8610a",
    borderRadius: "0.875rem",
  },
  elements: {
    rootBox: "w-full max-w-[420px]",
    card: "shadow-xl border border-[var(--color-border)] bg-[var(--color-bg-card)] rounded-2xl",
    headerTitle: "text-[var(--color-text-primary)] font-bold",
    headerSubtitle: "text-[var(--color-text-secondary)]",
    formButtonPrimary:
      "bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white font-semibold shadow-sm transition-colors",
    footerActionLink: "text-[var(--color-primary)] hover:text-[var(--color-primary-hover)] font-semibold",
    formFieldInput:
      "bg-[var(--color-bg-surface)] border-[var(--color-border)] text-[var(--color-text-primary)] focus:outline-none focus:ring-0",
  },
};

export function AuthShell({
  locale,
  mode,
  children,
}: {
  locale: string;
  mode: "sign-in" | "sign-up";
  children: ReactNode;
}) {
  const isEn = locale === "en";

  const title =
    mode === "sign-in"
      ? isEn
        ? "Welcome back to Planoka"
        : "Bon retour sur Planoka"
      : isEn
        ? "Join the Planoka community"
        : "Rejoignez la communauté Planoka";

  const subtitle = isEn
    ? "Discover verified local spots, reels, and deals shared by people around you."
    : "Découvrez les meilleurs plans, adresses et Reels partagés autour de vous.";

  const highlights = isEn
    ? [
        { icon: MapPin, text: "Interactive local map & nearby deals" },
        { icon: Compass, text: "Curated Reels & community recommendations" },
        { icon: ShieldCheck, text: "Moderated content & trusted profiles" },
      ]
    : [
        { icon: MapPin, text: "Carte interactive & bons plans géolocalisés" },
        { icon: Compass, text: "Reels locaux & découvertes personnalisées" },
        { icon: ShieldCheck, text: "Contenus modérés & profils vérifiés" },
      ];

  return (
    <div className="grid min-h-dvh bg-[var(--color-bg-page)] lg:grid-cols-2">
      {/* ── Panneau éditorial Planoka (Desktop) ── */}
      <div className="hidden flex-col justify-between bg-[#14110f] p-10 text-white lg:flex">
        <div className="flex items-center justify-between">
          <Link href={`/${locale}`} className="inline-flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary)] text-lg font-black text-white">
              P
            </span>
            <span className="text-xl font-bold tracking-tight">Planoka</span>
          </Link>
          <Link
            href={`/${locale}/plans`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-white/70 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {isEn ? "Explore plans" : "Explorer les plans"}
          </Link>
        </div>

        <div className="max-w-md space-y-6">
          <span className="inline-block rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-[#f5ae73]">
            {isEn ? "Local Social Platform" : "Plateforme sociale locale"}
          </span>
          <h1 className="text-3xl leading-tight font-bold tracking-tight xl:text-4xl">
            {title}
          </h1>
          <p className="text-sm leading-relaxed text-white/70">{subtitle}</p>

          <ul className="space-y-3 pt-2">
            {highlights.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm text-white/85">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-[#f5ae73]">
                  <Icon className="h-4 w-4" />
                </span>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-white/45">© {new Date().getFullYear()} Planoka</p>
      </div>

      {/* ── Formulaire Clerk personnalisé ── */}
      <div className="flex flex-col items-center justify-center px-4 py-8 sm:px-8">
        <div className="mb-6 flex w-full max-w-[420px] items-center justify-between lg:hidden">
          <Link href={`/${locale}`} className="inline-flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-primary)] text-base font-black text-white">
              P
            </span>
            <span className="text-lg font-bold text-[var(--color-text-primary)]">Planoka</span>
          </Link>
          <Link
            href={`/${locale}/plans`}
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {isEn ? "Home" : "Accueil"}
          </Link>
        </div>

        {children}
      </div>
    </div>
  );
}
