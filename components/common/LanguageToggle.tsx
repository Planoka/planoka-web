"use client";

import { useSafeAuth } from "@/components/providers/ClerkBridge";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { Globe } from "lucide-react";
import { locales, type Locale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { IS_MOCK_MODE, usersApi } from "@/lib/api";
import { setLocaleCookie } from "@/lib/locale-cookie";

export function LanguageToggle() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { isSignedIn } = useSafeAuth();
  const t = useTranslations("common");

  const toggleLocale = () => {
    const currentIndex = locales.indexOf(locale as Locale);
    const nextLocale = locales[(currentIndex + 1) % locales.length];
    setLocaleCookie(nextLocale);
    const pathWithoutLocale = pathname.replace(new RegExp(`^/${locale}`), "") || "/";
    if (isSignedIn && !IS_MOCK_MODE) {
      usersApi.updateMe({ langue: nextLocale === "en" ? "EN" : "FR" }).catch(() => {});
    }
    router.push(`/${nextLocale}${pathWithoutLocale}`);
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleLocale}
      className="gap-1"
      aria-label={t("language")}
    >
      <Globe className="h-4 w-4" />
      <span className="hidden text-[11px] font-semibold uppercase sm:inline">{locale}</span>
    </Button>
  );
}
