# Planoka Web — UX Interaction Audit (`U1`)

## Root Causes Identified

1. **iOS Safari `:active` pseudo-class not firing**: No `touchstart` listener was attached on `document.body`, and `-webkit-tap-highlight-color` used the default browser flash. Fixed by adding a passive `touchstart` listener in `MotionProvider` and `--tap-highlight` tokens in `app/[locale]/globals.css`.
2. **`transition-all` conflicts & sluggish press response**: `components/ui/button.tsx`, `tabs.tsx`, `badge.tsx`, `CategoryFilter.tsx`, `CategoryPills.tsx`, `DiscoverFeed.tsx`, and several page buttons used `transition-all` (default 150ms+), animating layout/border properties and delaying `:active` press feedback. Replaced with `.interactive` (`--dur-press: 90ms`, `--ease-press`) animating only `transform`, `background-color`, `color`, `border-color`, `opacity`, `box-shadow`, and `filter`.
3. **`disabled:pointer-events-none` hiding `cursor: not-allowed`**: `button.tsx` and `tabs.tsx` set `disabled:pointer-events-none`, preventing `cursor: not-allowed` from appearing on disabled controls. Removed `disabled:pointer-events-none` and standardized disabled cursor/opacity in `.interactive`.
4. **Hover styles on touch devices (sticky hover)**: Custom hover rules (e.g. `.cl-userPreview:hover`) were not gated by `@media (hover: hover)`. Moved hover feedback in `.interactive`, `.interactive-card`, and `.cl-userPreview` inside `@media (hover: hover)`.
5. **Touch targets below 44×44px on mobile**:
   - `components/ui/button.tsx`: `default` (`h-8`), `sm` (`h-7`), `xs` (`h-6`), `icon` (`size-8`) were < 44px on mobile. Added `min-h-11` / `min-w-11` on mobile (`md:min-h-0 md:min-w-0` on desktop).
   - `PlanCard.tsx`: mute button (`h-7 w-7`), favorite & more buttons (`h-10 w-10`), stats row buttons (`py-1`), and WhatsApp badge were < 44px. Upgraded to `h-11 w-11` / `min-h-11` on mobile while keeping them at `z-20`/`z-30` (`pointer-events-auto`) above the `z-10` overlay `<Link>`.
   - `LandingPageClient.tsx`: mobile CTA (`h-9`), mobile menu button (`h-10 w-10`), language switcher, and FAQ accordion buttons (`min-h-10`) upgraded to `min-h-11` / `h-11 w-11` with `.interactive` / `.interactive-link`.
   - `DiscoverFeed.tsx`: back button, mute button, and mobile action rail buttons upgraded to `min-h-11 min-w-11` with `.interactive`, `aria-pressed`, and `aria-busy`.
6. **Missing loading (`aria-busy`) and selected (`aria-pressed` / `data-selected`) states**: Added `loading` and `selected` props to `Button` in `components/ui/button.tsx` and `aria-busy` / `aria-pressed` across `PlanCard.tsx`, `CategoryFilter.tsx`, `CategoryPills.tsx`, and `DiscoverFeed.tsx`.

## Screens & Components Updated

| Screen / Component | File | Fixes Applied |
| --- | --- | --- |
| Global Design Tokens & CSS | `app/[locale]/globals.css` | Added `--tap-highlight`, `--ease-press`, `--dur-press` (90ms), `.interactive`, `.interactive-card`, `.interactive-link`, `@media (hover: hover)` gating, `touch-action: manipulation`, focus-visible rings |
| Shared Interaction Tokens | `lib/interaction.ts` | Created `interactionTokens` and `interactiveVariants` (`button`, `iconButton`, `chip`, `tab`, `navItem`, `menuItem`, `switch`) |
| Root Provider (iOS `:active`) | `components/providers/MotionProvider.tsx` | Added passive `touchstart` listener on `document.body` for iOS Safari `:active` support |
| UI Primitives | `components/ui/button.tsx`, `tabs.tsx`, `badge.tsx`, `input.tsx`, `textarea.tsx` | Applied `.interactive`, removed `transition-all` & `disabled:pointer-events-none`, added `loading` + `selected` props on `Button`, 44×44px mobile touch targets |
| Landing Page (`/[locale]`) | `components/landing/LandingPageClient.tsx` | Applied `.interactive` & `.interactive-link`, 44×44px mobile header/CTA/menu/FAQ targets |
| Plan Card (`/[locale]`, `/[locale]/plans`, `/[locale]/search`, `/[locale]/profile`) | `components/plans/PlanCard.tsx` | Applied `.interactive-card` and `.interactive`, ensured action buttons remain above `z-10` overlay link, upgraded touch targets to 44×44px, added `aria-pressed` & `aria-busy` |
| Reels (`/[locale]/reels`) | `components/explore/DiscoverFeed.tsx`, `components/explore/CategoryFilter.tsx` | Applied `.interactive`, 44×44px mobile touch targets, removed `transition-all`, added `aria-pressed` & `aria-busy` |
| Category Pills | `components/feed/CategoryPills.tsx` | Applied `.interactive`, `min-h-11` on mobile, `aria-pressed`, removed `transition-all` |
| Navigation Chrome | `components/layout/Navbar.tsx`, `components/layout/TabBarMobile.tsx` | Applied `.interactive` across nav links, icon buttons, and mobile tab bar items |
