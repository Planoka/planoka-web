"use client";

import Link from "next/link";
import { FileText, Printer, Shield, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getLegalDocument, type LegalDocId } from "@/lib/legal-content";

const DOC_ICONS = {
  privacy: Shield,
  terms: FileText,
  "community-rules": Users,
} as const;

export function LegalDocumentView({
  docId,
  locale,
  compact = false,
}: {
  docId: LegalDocId;
  locale: string;
  compact?: boolean;
}) {
  const doc = getLegalDocument(docId, locale);
  const Icon = DOC_ICONS[docId];
  const isEn = locale === "en";

  const otherDocs: { id: LegalDocId; label: string }[] = [
    { id: "terms", label: isEn ? "Terms of Use" : "Conditions d'utilisation" },
    { id: "privacy", label: isEn ? "Privacy Policy" : "Politique de confidentialité" },
    { id: "community-rules", label: isEn ? "Community Rules" : "Règles de la communauté" },
  ];

  return (
    <div className={compact ? "space-y-5" : "mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 print:py-4"}>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)] print:hidden">
            <Icon className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[var(--color-text-primary)] sm:text-3xl">
              {doc.title}
            </h1>
            <p className="text-sm text-[var(--color-text-tertiary)]">{doc.updatedLabel}</p>
          </div>
        </div>

        {!compact && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="gap-1.5 print:hidden"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            {isEn ? "Print" : "Imprimer"}
          </Button>
        )}
      </header>

      <p className="leading-relaxed text-[var(--color-text-secondary)]">{doc.intro}</p>

      {!compact && (
        <nav
          aria-label={isEn ? "Table of contents" : "Sommaire"}
          className="rounded-2xl bg-[var(--surface-elevated)] p-5 shadow-[var(--shadow-surface)] print:hidden"
        >
          <p className="mb-2.5 text-xs font-bold tracking-wider text-[var(--color-text-tertiary)] uppercase">
            {isEn ? "Table of contents" : "Sommaire"}
          </p>
          <ol className="grid gap-1.5 text-sm sm:grid-cols-2">
            {doc.sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="interactive-link text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}

      <div className="space-y-5">
        {doc.sections.map((section) => (
          <section
            key={section.id}
            id={compact ? undefined : section.id}
            className="scroll-mt-24 rounded-2xl bg-[var(--surface-elevated)] p-5 shadow-[var(--shadow-surface)] print:shadow-none print:p-2"
          >
            <h2 className="mb-2.5 text-base font-semibold text-[var(--color-text-primary)] sm:text-lg">
              {section.title}
            </h2>
            {section.paragraphs.map((paragraph, idx) => (
              <p
                key={idx}
                className="mt-2 leading-relaxed text-[var(--color-text-secondary)] first:mt-0"
              >
                {paragraph}
              </p>
            ))}
            {section.bullets && section.bullets.length > 0 && (
              <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-[var(--color-text-secondary)]">
                {section.bullets.map((bullet, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {bullet}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      {!compact && (
        <nav
          aria-label={isEn ? "Related legal documents" : "Autres documents légaux"}
          className="flex flex-wrap gap-3 pt-4 print:hidden"
        >
          {otherDocs
            .filter((d) => d.id !== docId)
            .map((d) => (
              <Link
                key={d.id}
                href={`/${locale}/${d.id}`}
                className="interactive rounded-full bg-[var(--surface-elevated)] px-4 py-2 text-xs font-semibold text-[var(--color-text-primary)] shadow-[var(--shadow-surface)] hover:text-[var(--color-primary)]"
              >
                {d.label}
              </Link>
            ))}
        </nav>
      )}
    </div>
  );
}
