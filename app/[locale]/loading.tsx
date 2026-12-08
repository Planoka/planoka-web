export default function LocaleLoading() {
  return (
    <div className="mx-auto min-h-[70dvh] w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Top filter pills skeleton */}
      <div className="mb-6 flex gap-2 overflow-hidden">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-9 w-24 shrink-0 animate-pulse rounded-full bg-[var(--color-bg-surface)]"
          />
        ))}
      </div>

      {/* Responsive card grid skeleton */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)]"
          >
            <div className="aspect-[4/5] w-full animate-pulse bg-[var(--color-bg-surface)]" />
            <div className="space-y-2.5 p-4">
              <div className="h-4 w-3/4 animate-pulse rounded bg-[var(--color-bg-surface)]" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-[var(--color-bg-surface)]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
