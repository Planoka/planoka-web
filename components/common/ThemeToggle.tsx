"use client";

import { useSyncExternalStore } from "react";
import { useSafeAuth } from "@/components/providers/ClerkBridge";
import { useTheme } from "next-themes";
import { Sun, Moon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { IS_MOCK_MODE, usersApi } from "@/lib/api";

const emptySubscribe = () => () => {};

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const { isSignedIn } = useSafeAuth();
  const t = useTranslations("theme");
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);

  const isDark = mounted && resolvedTheme === "dark";

  const handleToggle = () => {
    const nextTheme = isDark ? "light" : "dark";
    setTheme(nextTheme);
    if (isSignedIn && !IS_MOCK_MODE) {
      usersApi.updateMe({ theme: nextTheme === "dark" ? "DARK" : "LIGHT" }).catch(() => {});
    }
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={handleToggle}
      aria-label={isDark ? t("light") : t("dark")}
    >
      <span className="inline-flex transition-transform duration-200 active:rotate-45">
        {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </span>
    </Button>
  );
}
