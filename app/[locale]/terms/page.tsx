import { LegalDocumentView } from "@/components/legal/LegalDocumentView";

export default async function TermsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <LegalDocumentView docId="terms" locale={locale} />;
}
