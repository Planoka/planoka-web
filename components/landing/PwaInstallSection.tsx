"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { QRCodeSVG } from "qrcode.react";
import { Check, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  initPwaInstallListener,
  PWA_INSTALL_STATE_EVENT,
  triggerPwaInstall,
  type PwaInstallState,
} from "@/lib/pwa-install";
import { LandingFloat, LandingReveal } from "@/components/landing/LandingMotion";
import { useMotionLevel, useMotionVisibility } from "@/lib/motion";

export function PwaInstallSection() {
  const t = useTranslations("landing.redesign.install");
  const locale = useLocale();
  const [isInstalled, setIsInstalled] = useState(false);
  const [installUrl, setInstallUrl] = useState("");
  const [installState, setInstallState] = useState<PwaInstallState>("idle");
  const [activeIosStep, setActiveIosStep] = useState(0);
  const motionLevel = useMotionLevel();
  const { ref: installDetailsRef, isVisible: installDetailsVisible } =
    useMotionVisibility<HTMLDivElement>();
  const installStateTimerRef = useRef<number | null>(null);

  useEffect(() => {
    initPwaInstallListener();
    const timer = window.setTimeout(() => {
      const isStandalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
      setIsInstalled(isStandalone);
      setInstallUrl(`${window.location.origin}/${locale}`);
    }, 0);

    const handleAppInstalled = () => setIsInstalled(true);
    const handleInstallState = (event: Event) => {
      const stateEvent = event as CustomEvent<PwaInstallState>;
      setInstallState(stateEvent.detail);
      if (stateEvent.detail === "success") {
        setIsInstalled(true);
        if (installStateTimerRef.current) clearTimeout(installStateTimerRef.current);
        installStateTimerRef.current = window.setTimeout(() => setInstallState("idle"), 1600);
      }
    };
    window.addEventListener("appinstalled", handleAppInstalled);
    window.addEventListener(PWA_INSTALL_STATE_EVENT, handleInstallState);
    return () => {
      window.clearTimeout(timer);
      if (installStateTimerRef.current) clearTimeout(installStateTimerRef.current);
      window.removeEventListener("appinstalled", handleAppInstalled);
      window.removeEventListener(PWA_INSTALL_STATE_EVENT, handleInstallState);
    };
  }, [locale]);

  useEffect(() => {
    if (motionLevel !== "full" || !installDetailsVisible) return;
    const timer = window.setInterval(() => {
      setActiveIosStep((step) => (step + 1) % 3);
    }, 1800);
    return () => window.clearInterval(timer);
  }, [installDetailsVisible, motionLevel]);

  const qrValue =
    installUrl ||
    `${(process.env.NEXT_PUBLIC_APP_URL || "https://planoka-web.vercel.app").replace(/\/$/, "")}/${locale}`;
  const installLabel =
    installState === "installing"
      ? locale === "en"
        ? "Installing…"
        : "Installation…"
      : installState === "success"
        ? locale === "en"
          ? "Installed"
          : "Installée"
        : t("installButton");
  const handleInstall = async () => {
    const outcome = await triggerPwaInstall();
    if (outcome === "unavailable") {
      const ua = typeof window !== "undefined" ? window.navigator.userAgent.toLowerCase() : "";
      const isIos = /iphone|ipad|ipod/.test(ua);
      if (isIos) {
        toast.info(
          locale === "en"
            ? "On iPhone/iPad: tap Share (↑) then “Add to Home Screen”."
            : "Sur iPhone/iPad : touchez Partager puis « Sur l'écran d'accueil ».",
        );
      } else {
        toast.info(
          locale === "en"
            ? "Open your browser menu (⋮) and choose “Install app” / “Add to Home screen”."
            : "Ouvrez le menu de votre navigateur (⋮) puis choisissez « Installer l'application ».",
        );
      }
    }
  };

  const iosSteps = [
    t("iphoneStepOne", { number: 1 }),
    t("iphoneStepTwo", { number: 2 }),
    t("iphoneStepThree", { number: 3 }),
  ];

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
            <div ref={installDetailsRef} className="border-t border-[var(--color-border)]">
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
                {isInstalled && installState !== "success" ? (
                  <Link
                    href={`/${locale}/plans`}
                    className="inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--color-primary)] px-5 text-sm font-semibold text-white"
                  >
                    {t("openApp")}
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleInstall()}
                    disabled={installState === "installing"}
                    aria-busy={installState === "installing"}
                    className="inline-flex min-h-11 min-w-40 items-center justify-center gap-2 rounded-full bg-[var(--color-primary)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)]"
                  >
                    {installState === "installing" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : installState === "success" ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Download className="h-4 w-4" />
                    )}
                    <span aria-live="polite">{installLabel}</span>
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
                <div className="max-w-xs space-y-1 text-sm leading-6 text-[var(--color-text-secondary)]">
                  {iosSteps.map((step, index) => (
                    <p
                      key={step}
                      className={`transition-colors duration-200 ${
                        motionLevel === "full" && activeIosStep === index
                          ? "font-semibold text-[var(--color-primary)]"
                          : ""
                      }`}
                    >
                      {step}
                    </p>
                  ))}
                </div>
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
                    onClick={() => void handleInstall()}
                    disabled={installState === "installing"}
                    aria-busy={installState === "installing"}
                    className="mt-4 inline-flex min-h-11 min-w-40 items-center justify-center gap-2 rounded-full border border-[var(--color-border-strong)] px-5 text-sm font-semibold text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-bg-surface)]"
                  >
                    {installState === "installing" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : installState === "success" ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Download className="h-4 w-4" />
                    )}
                    <span aria-live="polite">{installLabel}</span>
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
