export const LEGAL_VERSIONS = {
  terms: "1.0",
  privacy: "1.0",
  rules: "1.0",
} as const;

export const LEGAL_LAST_UPDATED_ISO = "2026-12-20";

/**
 * Placeholders entre [crochets] regroupés dans un seul fichier de configuration
 * pour faciliter leur complétion avant mise en production.
 */
export const LEGAL_PLACEHOLDERS = {
  brandName: "Planoka",
  companyLegalName: "[raison sociale et forme juridique]",
  companyAddress: "[adresse]",
  city: "Douala",
  country: "Cameroun",
  countryEn: "Cameroon",
  jurisdictionCity: "[Douala]",
  privacyEmail: "[bonjour@planoka.app]",
  supportEmail: "[support@planoka.app]",
  dataAuthority: "[nom de l'autorité à confirmer]",
  retentionAccountDeletionFr: "[30 jours]",
  retentionAccountDeletionEn: "[30 days]",
  retentionBackupsFr: "[90 jours]",
  retentionBackupsEn: "[90 days]",
  retentionUsageEventsFr: "[90 jours]",
  retentionUsageEventsEn: "[90 days]",
  retentionSecurityLogsFr: "[12 mois]",
  retentionSecurityLogsEn: "[12 months]",
  rightsResponseFr: "[30 jours]",
  rightsResponseEn: "[30 days]",
} as const;

export interface LegalConsentState {
  termsVersion?: string | null;
  privacyVersion?: string | null;
  rulesVersion?: string | null;
}

export function hasAcceptedCurrentLegal(user: LegalConsentState | null | undefined): boolean {
  if (!user) return false;
  return (
    user.termsVersion === LEGAL_VERSIONS.terms &&
    user.privacyVersion === LEGAL_VERSIONS.privacy &&
    user.rulesVersion === LEGAL_VERSIONS.rules
  );
}
