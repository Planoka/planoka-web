export default function LocaleLoading() {
  return (
    <div className="mx-auto min-h-[70dvh] w-full max-w-5xl px-3 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[600px] space-y-6">
        {/* Stories pills skeleton */}
        <div className="flex gap-3.5 overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex shrink-0 flex-col items-center gap-1.5">
              <div className="h-16 w-16 animate-pulse rounded-full bg-[var(--color-bg-surface)]" />
              <div className="h-2.5 w-12 animate-pulse rounded bg-[var(--color-bg-surface)]" />
            </div>
          ))}
        </div>

        {/* Feed post skeleton */}
        {Array.from({ length: 2 }).map((_, i) => (
          <div
            key={i}
            className="overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-card)]"
          >
            <div className="flex items-center gap-3 px-4 py-3.5">
              <div className="h-10 w-10 animate-pulse rounded-full bg-[var(--color-bg-surface)]" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-28 animate-pulse rounded bg-[var(--color-bg-surface)]" />
                <div className="h-2.5 w-20 animate-pulse rounded bg-[var(--color-bg-surface)]" />
              </div>
            </div>
            <div className="aspect-[4/5] max-h-[540px] w-full animate-pulse bg-[var(--color-bg-surface)]" />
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
