export function FeedPostSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-[var(--radius-card)] border-0 bg-transparent sm:border sm:border-[var(--color-border)] sm:bg-[var(--color-bg-card)]"
    >
      {/* Header matching InstagramPlanPost */}
      <div className="flex items-center justify-between gap-2 px-3 py-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-[var(--color-bg-surface)]" />
          <div className="space-y-1.5">
            <div className="h-3.5 w-28 animate-pulse rounded bg-[var(--color-bg-surface)]" />
            <div className="h-2.5 w-20 animate-pulse rounded bg-[var(--color-bg-surface)]" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-6 w-20 animate-pulse rounded-full bg-[var(--color-bg-surface)]" />
          <div className="h-5 w-5 animate-pulse rounded-full bg-[var(--color-bg-surface)]" />
        </div>
      </div>

      {/* Media matching aspect-[4/5] max-h-[540px] */}
      <div className="aspect-[4/5] max-h-[540px] w-full animate-pulse bg-[var(--color-bg-surface)]" />

      {/* Actions bar + text footer matching InstagramPlanPost */}
      <div className="px-3 pt-2 pb-3 sm:px-4">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="h-5 w-10 animate-pulse rounded-full bg-[var(--color-bg-surface)]" />
            <div className="h-5 w-10 animate-pulse rounded-full bg-[var(--color-bg-surface)]" />
            <div className="h-5 w-10 animate-pulse rounded-full bg-[var(--color-bg-surface)]" />
            <div className="h-5 w-10 animate-pulse rounded-full bg-[var(--color-bg-surface)]" />
          </div>
          <div className="h-5 w-10 animate-pulse rounded-full bg-[var(--color-bg-surface)]" />
        </div>
        <div className="space-y-2">
          <div className="h-3.5 w-11/12 animate-pulse rounded bg-[var(--color-bg-surface)]" />
          <div className="h-3.5 w-2/3 animate-pulse rounded bg-[var(--color-bg-surface)]" />
          <div className="h-2.5 w-24 animate-pulse rounded bg-[var(--color-bg-surface)] pt-1" />
        </div>
      </div>
    </div>
  );
}

export function PlansPageSkeleton() {
  return (
    <div className="min-h-screen bg-[var(--color-bg-page)] pt-4 pb-10 sm:pt-6">
      <div className="mx-auto grid w-full max-w-[var(--layout-feed-width)] grid-cols-1 gap-10 px-0 min-[1160px]:max-w-[838px] min-[1160px]:grid-cols-[minmax(0,var(--layout-feed-width))_var(--layout-right-rail-width)] min-[1160px]:justify-center">
        {/* Main Feed Column */}
        <div className="mx-auto w-full min-w-0 max-w-[var(--layout-feed-width)]">
          {/* CategoryStoriesBar skeleton */}
          <div className="mb-3 flex gap-3.5 overflow-hidden px-3 py-1 sm:px-0">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="flex shrink-0 flex-col items-center gap-1.5">
                <div className="h-14 w-14 animate-pulse rounded-full bg-[var(--color-bg-surface)]" />
                <div className="h-2.5 w-12 animate-pulse rounded bg-[var(--color-bg-surface)]" />
              </div>
            ))}
          </div>

          {/* Sort tabs skeleton */}
          <div className="mb-3 flex justify-center gap-6 border-b border-[var(--color-border)] px-3 py-2.5 sm:px-0">
            <div className="h-4 w-16 animate-pulse rounded bg-[var(--color-bg-surface)]" />
            <div className="h-4 w-20 animate-pulse rounded bg-[var(--color-bg-surface)]" />
          </div>

          {/* Feed posts skeleton */}
          <div className="space-y-6">
            {Array.from({ length: 2 }, (_, i) => (
              <FeedPostSkeleton key={i} />
            ))}
          </div>
        </div>

        {/* Desktop Right Rail Skeleton */}
        <aside className="hidden min-[1160px]:block" aria-hidden="true">
          <div className="space-y-7">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 shrink-0 animate-pulse rounded-full bg-[var(--color-bg-surface)]" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-28 animate-pulse rounded bg-[var(--color-bg-surface)]" />
                <div className="h-2.5 w-36 animate-pulse rounded bg-[var(--color-bg-surface)]" />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="h-3.5 w-24 animate-pulse rounded bg-[var(--color-bg-surface)]" />
                <div className="h-3 w-14 animate-pulse rounded bg-[var(--color-bg-surface)]" />
              </div>
              {Array.from({ length: 5 }, (_, index) => (
                <div key={index} className="flex items-center gap-3 py-1">
                  <div className="h-14 w-14 shrink-0 animate-pulse rounded-lg bg-[var(--color-bg-surface)]" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-4/5 animate-pulse rounded bg-[var(--color-bg-surface)]" />
                    <div className="h-3 w-2/3 animate-pulse rounded bg-[var(--color-bg-surface)]" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
