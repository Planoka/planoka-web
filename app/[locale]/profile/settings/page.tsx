"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useAuth, useClerk } from "@clerk/nextjs";
import { useTheme } from "next-themes";
import { useQueryClient } from "@tanstack/react-query";
import { m } from "motion/react";
import { IS_MOCK_MODE, usersApi } from "@/lib/api";
import { setLocaleCookie } from "@/lib/locale-cookie";
import { clearAllClientCaches } from "@/lib/logout-cleanup";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { PwaInstallModal } from "@/components/pwa/PwaInstallModal";
import {
  ArrowLeft,
  Download,
  UserRoundPen,
  ShieldCheck,
  Bell,
  Globe,
  Moon,
  HelpCircle,
  MessageSquareText,
  FileText,
  Scale,
  Users,
  Cookie,
  ChevronRight,
  LogOut,
  Loader2,
} from "lucide-react";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

const emptySubscribe = () => () => {};

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className={cn(
        "interactive-switch relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200",
        checked ? "bg-[var(--color-primary)]" : "bg-[var(--color-border-strong)]"
      )}
    >
      <span
        className={cn(
          "block h-5.5 w-5.5 rounded-full bg-white shadow-sm transition-transform duration-200",
          checked ? "translate-x-[22px]" : "translate-x-[3px]"
        )}
      />
    </button>
  );
}

function SettingsRow({
  icon: Icon,
  label,
  href,
  trailing,
  onClick,
  accent = "default",
}: {
  icon: React.ElementType;
  label: string;
  href?: string;
  trailing?: React.ReactNode;
  onClick?: () => void;
  accent?: "primary" | "default";
}) {
  const content = (
    <div className="flex min-h-[56px] items-center gap-3.5 px-4 py-3 sm:px-5">
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors",
          accent === "primary"
            ? "bg-[var(--color-primary-light)] text-[var(--color-primary)]"
            : "bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)]"
        )}
      >
        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>
      <span className="flex-1 text-[15px] font-medium text-[var(--color-text-primary)]">
        {label}
      </span>
      {trailing ?? (
        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-text-tertiary)]" aria-hidden="true" />
      )}
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="interactive-row block transition-colors hover:bg-[var(--color-bg-surface)]/70">
        {content}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="interactive-row block w-full text-left transition-colors hover:bg-[var(--color-bg-surface)]/70"
      >
        {content}
      </button>
    );
  }

  return <div>{content}</div>;
}

function SectionHeader({ title }: { title: string }) {
  return (
    <h2 className="mt-7 mb-2.5 px-2 text-[11px] font-bold tracking-[0.12em] text-[var(--color-text-tertiary)] uppercase">
      {title}
    </h2>
  );
}

export default function SettingsPage() {
  const locale = useLocale();
  const t = useTranslations("profile.settings");
  const tPwa = useTranslations("pwa");
  const router = useRouter();
  const { signOut } = useClerk();
  const { isSignedIn } = useAuth();
  const queryClient = useQueryClient();
  const { resolvedTheme, setTheme } = useTheme();
  const { isInstalled, inAppName, modalMode, setModalMode, install } = usePwaInstall();

  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const isDark = mounted && resolvedTheme === "dark";
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await clearAllClientCaches(queryClient);
      await signOut();
      notify.successMessage(t("signOutSuccess"));
      router.push(`/${locale}`);
    } catch {
      notify.errorMessage(t("signOutError"));
      setIsSigningOut(false);
    }
  };

  const handleDarkToggle = (checked: boolean) => {
    const next = checked ? "dark" : "light";
    setTheme(next);
    if (isSignedIn && !IS_MOCK_MODE) {
      usersApi.updateMe({ theme: checked ? "DARK" : "LIGHT" }).catch(() => {});
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg-page)] pb-28 md:pb-12">
      <div className="sticky top-0 z-40 bg-[var(--color-bg-page)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-3 px-4">
          <button
            type="button"
            onClick={() => {
              if (typeof window !== "undefined" && window.history.length > 1) {
                router.back();
              } else {
                router.push(`/${locale}/profile`);
              }
            }}
            className="interactive-icon-btn flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-bg-card)] text-[var(--color-text-primary)] shadow-xs"
            aria-label={t("back")}
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <span className="text-base font-semibold text-[var(--color-text-primary)]">
            {t("title")}
          </span>
        </div>
      </div>

      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="mx-auto max-w-2xl px-4 pt-3"
      >
        <div className="mb-2 px-1">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-3xl">
            {t("title")}
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t("subtitle")}</p>
        </div>

        <SectionHeader title={t("sections.account")} />
        <div className="overflow-hidden rounded-3xl bg-[var(--color-bg-card)] shadow-[var(--shadow-card)] divide-y divide-[var(--color-border)]/50">
          <SettingsRow
            icon={UserRoundPen}
            label={t("items.editProfile")}
            href={`/${locale}/profile/edit`}
            accent="primary"
          />
          <SettingsRow
            icon={ShieldCheck}
            label={t("items.security")}
            href={`/${locale}/profile/security`}
            accent="primary"
          />
          <SettingsRow
            icon={Bell}
            label={t("items.pushNotifications")}
            href={`/${locale}/profile/settings/notifications`}
            accent="primary"
          />
        </div>

        <SectionHeader title={t("sections.preferences")} />
        <div className="overflow-hidden rounded-3xl bg-[var(--color-bg-card)] shadow-[var(--shadow-card)] divide-y divide-[var(--color-border)]/50">
          <SettingsRow
            icon={Globe}
            label={t("items.language")}
            onClick={() => {
              const nextLocale = locale === "fr" ? "en" : "fr";
              setLocaleCookie(nextLocale);
              if (isSignedIn && !IS_MOCK_MODE) {
                usersApi.updateMe({ langue: nextLocale === "en" ? "EN" : "FR" }).catch(() => {});
              }
              router.push(`/${nextLocale}/profile/settings`);
            }}
            trailing={
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text-secondary)]">
                {locale === "fr" ? "Français" : "English"}
              </span>
            }
          />
          <SettingsRow
            icon={Moon}
            label={t("items.darkMode")}
            onClick={() => handleDarkToggle(!isDark)}
            trailing={
              <Toggle
                checked={isDark}
                onChange={handleDarkToggle}
                label={t("items.darkMode")}
              />
            }
          />
          {!isInstalled && (
            <SettingsRow
              icon={Download}
              label={tPwa("installTitle")}
              onClick={() => void install()}
              accent="primary"
            />
          )}
        </div>

        <SectionHeader title={t("sections.support")} />
        <div className="overflow-hidden rounded-3xl bg-[var(--color-bg-card)] shadow-[var(--shadow-card)] divide-y divide-[var(--color-border)]/50">
          <SettingsRow
            icon={HelpCircle}
            label={t("items.help")}
            onClick={() => notify.infoMessage(t("soon"))}
          />
          <SettingsRow
            icon={MessageSquareText}
            label={t("items.contact")}
            onClick={() => notify.infoMessage(t("soon"))}
          />
          <SettingsRow icon={FileText} label={t("items.privacy")} href={`/${locale}/privacy`} />
          <SettingsRow icon={Scale} label={t("items.terms")} href={`/${locale}/terms`} />
          <SettingsRow icon={Users} label={t("items.communityRules")} href={`/${locale}/community-rules`} />
          <SettingsRow
            icon={Cookie}
            label={t("items.cookiePreferences")}
            onClick={() => window.dispatchEvent(new Event("planoka:open-cookie-preferences"))}
          />
        </div>

        <div className="mt-7">
          <button
            type="button"
            onClick={handleSignOut}
            disabled={isSigningOut}
            className="interactive-btn flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-red-500/10 py-3.5 text-[15px] font-semibold text-[var(--color-danger)] transition-colors hover:bg-red-500/15 disabled:opacity-60"
          >
            {isSigningOut ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <LogOut className="h-5 w-5" />
            )}
            {t("signOut")}
          </button>
        </div>

        <p className="mt-5 mb-6 text-center text-xs text-[var(--color-text-tertiary)]">
          Planoka v1.0.0 ({t("build")} 42)
        </p>
      </m.div>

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
