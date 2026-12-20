import { cva, type VariantProps } from "class-variance-authority";

/**
 * Shared interaction system tokens & variants for Planoka.
 * Guarantees consistent cursor, @media(hover:hover) hover, <=100ms pressed feedback,
 * focus-visible ring, disabled, loading (aria-busy), selected, and 44x44px mobile touch targets.
 */
export const interactionTokens = {
  base: "interactive inline-flex items-center justify-center select-none outline-none",
  touchTarget: "min-h-11 min-w-11 md:min-h-0 md:min-w-0",
  touchTargetY: "min-h-11 md:min-h-0",
  card: "interactive-card",
  link: "interactive-link",
  input:
    "touch-manipulation outline-none transition-[border-color,box-shadow,background-color] duration-150 ease-out focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
} as const;

export const interactiveVariants = cva(interactionTokens.base, {
  variants: {
    kind: {
      button:
        "rounded-lg font-medium whitespace-nowrap data-[selected=true]:ring-2 data-[selected=true]:ring-[var(--color-primary)]",
      iconButton:
        "rounded-full data-[selected=true]:bg-[var(--color-primary-light)] data-[selected=true]:text-[var(--color-primary)]",
      chip: "rounded-full font-medium whitespace-nowrap data-[selected=true]:bg-[var(--color-primary)] data-[selected=true]:text-white",
      tab: "rounded-md font-medium whitespace-nowrap data-[selected=true]:bg-[var(--color-bg-card)] data-[selected=true]:text-[var(--color-text-primary)] data-[selected=true]:shadow-sm",
      navItem:
        "rounded-xl font-medium data-[selected=true]:text-[var(--color-primary)]",
      menuItem:
        "w-full justify-start gap-3 rounded-xl px-3 py-2.5 text-sm font-medium",
      switch:
        "rounded-full data-[selected=true]:bg-[var(--color-primary)]",
    },
    touch: {
      none: "",
      target: "min-h-11 min-w-11 md:min-h-0 md:min-w-0",
      height: "min-h-11 md:min-h-0",
    },
  },
  defaultVariants: {
    kind: "button",
    touch: "height",
  },
});

export type InteractiveVariantProps = VariantProps<typeof interactiveVariants>;
