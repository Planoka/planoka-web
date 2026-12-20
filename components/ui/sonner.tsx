"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import {
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
  OctagonXIcon,
  Loader2Icon,
} from "lucide-react"

const Toaster = ({ ...props }: ToasterProps) => {
  const { resolvedTheme = "light" } = useTheme()

  return (
    <div aria-live="polite" aria-atomic="true">
      <Sonner
        theme={resolvedTheme === "dark" ? "dark" : "light"}
        position="top-center"
        offset="calc(env(safe-area-inset-top, 0px) + 12px)"
        mobileOffset="calc(env(safe-area-inset-top, 0px) + 12px)"
        swipeDirections={["top"]}
        duration={4000}
        visibleToasts={3}
        className="toaster group"
        icons={{
          success: <CircleCheckIcon className="size-4 text-[var(--color-success)]" />,
          info: <InfoIcon className="size-4 text-[var(--color-info)]" />,
          warning: <TriangleAlertIcon className="size-4 text-[var(--color-warning)]" />,
          error: <OctagonXIcon className="size-4 text-[var(--color-danger)]" />,
          loading: <Loader2Icon className="size-4 animate-spin text-[var(--color-primary)]" />,
        }}
        style={
          {
            "--normal-bg": "var(--surface-floating)",
            "--normal-text": "var(--popover-foreground)",
            "--normal-border": "transparent",
            "--border-radius": "1rem",
          } as React.CSSProperties
        }
        toastOptions={{
          classNames: {
            toast:
              "cn-toast !border-0 !bg-[var(--surface-floating)] !text-[var(--color-text-primary)] !shadow-[var(--shadow-floating)] !rounded-2xl !px-4 !py-3",
            title: "text-sm font-medium leading-snug",
            description: "text-xs text-[var(--color-text-secondary)]",
            actionButton:
              "interactive !rounded-lg !bg-[var(--color-primary)] !text-white !text-xs !font-semibold",
            cancelButton:
              "interactive !rounded-lg !bg-[var(--color-bg-surface)] !text-[var(--color-text-secondary)] !text-xs !font-medium",
          },
        }}
        {...props}
      />
    </div>
  )
}

export { Toaster }
