import { LegalDocumentView } from "@/components/legal/LegalDocumentView";

export const revalidate = 86400;

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <LegalDocumentView docId="privacy" locale={locale} />;
}
