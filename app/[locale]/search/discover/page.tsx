import { redirect } from "next/navigation";

export default async function LegacyReelsRedirect({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect(`/${locale}/reels`);
}
