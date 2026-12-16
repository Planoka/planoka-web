"use client";

import { useEffect, type ReactNode } from "react";
import { ThemeProvider } from "next-themes";

export function ThemeProviderWrapper({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.add("theme-transitions-enabled");
    return () => document.documentElement.classList.remove("theme-transitions-enabled");
  }, []);

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      {children}
    </ThemeProvider>
  );
}
