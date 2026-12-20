import { LegalDocumentView } from "@/components/legal/LegalDocumentView";

export default async function CommunityRulesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <LegalDocumentView docId="community-rules" locale={locale} />;
}
