export default function ExploreLoading() {
  return (
    <div
      aria-hidden="true"
      className="relative h-[calc(100dvh-140px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full overflow-hidden bg-[var(--color-bg-surface)] md:h-[calc(100dvh-64px)]"
    >
      {/* Top overlay search + category pills matching ExplorePageClient */}
      <div className="absolute inset-x-0 top-3 z-10 flex flex-col gap-2.5 px-3 sm:px-6">
        <div className="mx-auto h-11 w-full max-w-xl animate-pulse rounded-full bg-[var(--color-bg-card)] shadow-sm" />
        <div className="mx-auto flex w-full max-w-3xl gap-2 overflow-hidden">
          {Array.from({ length: 6 }, (_, i) => (
            <div
              key={i}
              className="h-8 w-24 shrink-0 animate-pulse rounded-full bg-[var(--color-bg-card)] shadow-sm"
            />
          ))}
        </div>
      </div>

      {/* Simulated map pins */}
      <div className="absolute top-1/3 left-1/4 h-8 w-20 animate-pulse rounded-full bg-[var(--color-bg-card)]/90 shadow" />
      <div className="absolute top-1/2 left-1/2 h-8 w-24 animate-pulse rounded-full bg-[var(--color-bg-card)]/90 shadow" />
      <div className="absolute top-2/5 right-1/4 h-8 w-20 animate-pulse rounded-full bg-[var(--color-bg-card)]/90 shadow" />

      {/* Bottom locate button */}
      <div className="absolute right-4 bottom-6 h-11 w-11 animate-pulse rounded-full bg-[var(--color-bg-card)] shadow-md" />
    </div>
  );
}
