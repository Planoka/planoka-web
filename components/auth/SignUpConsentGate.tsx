"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink } from "lucide-react";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { LegalDocumentView } from "@/components/legal/LegalDocumentView";
import type { LegalDocId } from "@/lib/legal-content";
import { LEGAL_VERSIONS } from "@/lib/legal-config";

export const PENDING_CONSENT_KEY = "planoka_pending_consent_v1";

export function SignUpConsentGate({
  locale,
  children,
}: {
  locale: string;
  children: ReactNode;
}) {
  const t = useTranslations("legalConsent");
  const [accepted, setAccepted] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<LegalDocId | null>(null);
  const clerkWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = clerkWrapRef.current;
    if (!el) return;
    if (accepted) {
      el.removeAttribute("inert");
      try {
        localStorage.setItem(
          PENDING_CONSENT_KEY,
          JSON.stringify({
            termsVersion: LEGAL_VERSIONS.terms,
            privacyVersion: LEGAL_VERSIONS.privacy,
            rulesVersion: LEGAL_VERSIONS.rules,
            acceptedAt: new Date().toISOString(),
          })
        );
      } catch {
        // Ignore storage errors
      }
    } else {
      el.setAttribute("inert", "");
      try {
        localStorage.removeItem(PENDING_CONSENT_KEY);
      } catch {
        // Ignore storage errors
      }
    }
  }, [accepted]);

  return (
    <div className="w-full space-y-4">
      <div className="rounded-2xl bg-[var(--surface-elevated)] p-4 shadow-[var(--shadow-surface)]">
        <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-[var(--color-text-secondary)]">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            required
            aria-required="true"
            className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-primary)]"
          />
          <span>
            {t("checkboxPrefix")}
            <button
              type="button"
              onClick={() => setPreviewDoc("terms")}
              className="interactive-link font-semibold text-[var(--color-primary)] underline underline-offset-2"
            >
              {t("termsLink")}
            </button>
            {", "}
            <button
              type="button"
              onClick={() => setPreviewDoc("privacy")}
              className="interactive-link font-semibold text-[var(--color-primary)] underline underline-offset-2"
            >
              {t("privacyLink")}
            </button>{" "}
            {t("and")}{" "}
            <button
              type="button"
              onClick={() => setPreviewDoc("community-rules")}
              className="interactive-link font-semibold text-[var(--color-primary)] underline underline-offset-2"
            >
              {t("rulesLink")}
            </button>
            . {t("ageStatement")}
          </span>
        </label>
        {!accepted && (
          <p className="mt-2 pl-8 text-[11px] font-medium text-[var(--color-primary)]">
            {t("requiredHint")}
          </p>
        )}
      </div>

      <div
        ref={clerkWrapRef}
        aria-disabled={!accepted}
        className={
          accepted
            ? "transition-opacity duration-150"
            : "pointer-events-none opacity-50 select-none transition-opacity duration-150"
        }
      >
        {children}
      </div>

      <ResponsiveDialog
        open={previewDoc !== null}
        onOpenChange={(open) => {
          if (!open) setPreviewDoc(null);
        }}
      >
        <ResponsiveDialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle className="sr-only">
              {previewDoc ?? ""}
            </ResponsiveDialogTitle>
          </ResponsiveDialogHeader>
          {previewDoc && <LegalDocumentView docId={previewDoc} locale={locale} compact />}
          <ResponsiveDialogFooter>
            {previewDoc && (
              <a
                href={`/${locale}/${previewDoc}`}
                target="_blank"
                rel="noopener noreferrer"
                className="interactive inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-[var(--color-primary)] hover:bg-[var(--color-bg-surface)] md:min-h-0"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                {t("openNewTab")}
              </a>
            )}
            <Button type="button" onClick={() => setPreviewDoc(null)}>
              {locale === "en" ? "Close" : "Fermer"}
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
