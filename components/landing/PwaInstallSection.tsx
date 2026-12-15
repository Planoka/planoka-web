"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { QRCodeSVG } from "qrcode.react";
import { requestPwaInstall } from "@/lib/pwa-install";
import { LandingFloat, LandingReveal } from "@/components/landing/LandingMotion";

export function PwaInstallSection() {
  const t = useTranslations("landing.redesign.install");
  const locale = useLocale();
  const [isInstalled, setIsInstalled] = useState(false);
  const [installUrl, setInstallUrl] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const isStandalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
      setIsInstalled(isStandalone);
      setInstallUrl(`${window.location.origin}/${locale}`);
    }, 0);

    const handleAppInstalled = () => setIsInstalled(true);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, [locale]);

  const qrValue =
    installUrl ||
    `${(process.env.NEXT_PUBLIC_APP_URL || "https://planoka-web.vercel.app").replace(/\/$/, "")}/${locale}`;

  return (
    <section
      id="installer"
      className="scroll-mt-24 border-y border-[var(--color-border)] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <LandingReveal className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <LandingFloat className="h-full" distance={3} duration={7}>
            <p className="text-sm font-semibold text-[var(--color-primary)]">
              {t("eyebrow")}
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">
              {t("title")}{" "}
              <span className="text-[var(--color-primary)]">{t("titleHighlight")}</span>
            </h2>
            <p className="mt-4 leading-7 text-[var(--color-text-secondary)]">
              {t("description")}
            </p>
            <p className="mt-5 text-sm text-[var(--color-text-secondary)]">
              {t("benefitFullscreen")} · {t("benefitFast")} · {t("benefitOffline")}
            </p>
          </LandingFloat>
          <LandingFloat className="h-full" distance={3} duration={7.8} delay={0.6}>
            <div className="border-t border-[var(--color-border)]">
              <div className="grid gap-6 border-b border-[var(--color-border)] py-6 sm:grid-cols-[1fr_auto] sm:items-center">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-primary)]">
                    {t("androidLabel")}
                  </p>
                  <h3 className="mt-2 text-xl font-bold text-[var(--color-text-primary)]">
                    {t(isInstalled ? "installedTitle" : "androidTitle")}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">
                    {t(isInstalled ? "installedDescription" : "androidDescription")}
                  </p>
                </div>
                {isInstalled ? (
                  <Link
                    href={`/${locale}/plans`}
                    className="inline-flex min-h-11 items-center justify-center rounded-[50%] bg-[var(--color-primary)] px-5 text-sm font-semibold text-white"
                  >
                    {t("openApp")}
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={requestPwaInstall}
                    className="inline-flex min-h-11 items-center justify-center rounded-[50%] bg-[var(--color-primary)] px-5 text-sm font-semibold text-white"
                  >
                    {t("installButton")}
                  </button>
                )}
              </div>

              <div className="grid gap-6 border-b border-[var(--color-border)] py-6 sm:grid-cols-[1fr_auto] sm:items-center">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-primary)]">
                    {t("iphoneLabel")}
                  </p>
                  <h3 className="mt-2 text-xl font-bold text-[var(--color-text-primary)]">
                    {t("iphoneTitle")}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">
                    {t("iphoneDescription")}
                  </p>
                </div>
                <p className="max-w-xs text-sm leading-6 text-[var(--color-text-secondary)]">
                  {t("iphoneStepOne", { number: 1 })} ·{" "}
                  {t("iphoneStepTwo", { number: 2 })} ·{" "}
                  {t("iphoneStepThree", { number: 3 })}
                </p>
              </div>

              <div className="grid gap-6 py-6 sm:grid-cols-[1fr_auto] sm:items-center">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-primary)]">
                    {t("desktopLabel")}
                  </p>
                  <h3 className="mt-2 text-xl font-bold text-[var(--color-text-primary)]">
                    {t("desktopTitle")}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">
                    {t("desktopDescription")}
                  </p>
                  <button
                    type="button"
                    onClick={requestPwaInstall}
                    className="mt-4 inline-flex min-h-11 items-center justify-center rounded-[50%] border border-[var(--color-border-strong)] px-5 text-sm font-semibold text-[var(--color-text-primary)]"
                  >
                    {t("installButton")}
                  </button>
                </div>
                <div className="mx-auto bg-white p-2 sm:mx-0">
                  <QRCodeSVG value={qrValue} size={112} level="M" title={t("qrLabel")} />
                </div>
              </div>
            </div>
          </LandingFloat>
        </LandingReveal>
      </div>
    </section>
  );
}
