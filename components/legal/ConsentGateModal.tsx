"use client";

import { useState } from "react";
import { useSafeAuth } from "@/components/providers/ClerkBridge";
import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink, ShieldCheck } from "lucide-react";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { LegalDocumentView } from "@/components/legal/LegalDocumentView";
import type { LegalDocId } from "@/lib/legal-content";
import { hasAcceptedCurrentLegal, LEGAL_VERSIONS } from "@/lib/legal-config";
import { IS_MOCK_MODE, unwrapApiData, usersApi } from "@/lib/api";
import { normalizeUser } from "@/lib/api-adapters";
import { queryKeys } from "@/lib/queryKeys";
import { notify } from "@/lib/notify";
import { useStore } from "@/store/useStore";

export function ConsentGateModal() {
  const locale = useLocale();
  const pathname = usePathname();
  const t = useTranslations("legalConsent");
  const { isSignedIn } = useSafeAuth();
  const queryClient = useQueryClient();
  const currentUser = useStore((s) => s.currentUser);
  const setCurrentUser = useStore((s) => s.setCurrentUser);

  const [accepted, setAccepted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<LegalDocId | null>(null);

  const isLegalRoute =
    pathname.includes("/privacy") ||
    pathname.includes("/terms") ||
    pathname.includes("/community-rules") ||
    pathname.includes("/sign-in") ||
    pathname.includes("/sign-up");

  const needsConsent =
    !IS_MOCK_MODE &&
    Boolean(isSignedIn) &&
    currentUser !== null &&
    !hasAcceptedCurrentLegal(currentUser) &&
    !isLegalRoute;

  const handleAccept = async () => {
    if (!accepted) return;
    setSaving(true);
    try {
      const { data } = await usersApi.recordConsent({
        termsVersion: LEGAL_VERSIONS.terms,
        privacyVersion: LEGAL_VERSIONS.privacy,
        rulesVersion: LEGAL_VERSIONS.rules,
        acceptedAt: new Date().toISOString(),
      });
      const updated = normalizeUser(unwrapApiData<Record<string, unknown>>(data));
      setCurrentUser(updated);
      queryClient.setQueryData(queryKeys.auth.me, updated);
    } catch {
      notify.errorMessage(t("saveError"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <ResponsiveDialog open={needsConsent} onOpenChange={() => {}}>
        <ResponsiveDialogContent
          showCloseButton={false}
          onEscapeKeyDown={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          className="sm:max-w-md"
        >
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
              {t("modalTitle")}
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>{t("modalDescription")}</ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-[var(--color-bg-surface)] p-4 text-xs leading-relaxed text-[var(--color-text-secondary)]">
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

          <ResponsiveDialogFooter>
            <Button
              type="button"
              disabled={!accepted}
              loading={saving}
              onClick={handleAccept}
              className="w-full"
            >
              {t("acceptAndContinue")}
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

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
    </>
  );
}
