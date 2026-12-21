export default function ReelsLoading() {
  return (
    <div
      aria-hidden="true"
      className="relative flex h-[calc(100dvh-var(--layout-bottom-bar-height)-env(safe-area-inset-bottom))] w-full items-center justify-center bg-black md:h-dvh"
    >
      {/* 9:16 vertical Reel card skeleton */}
      <div className="relative h-full w-full max-w-[430px] overflow-hidden bg-zinc-900 md:h-[92dvh] md:rounded-2xl">
        <div className="h-full w-full animate-pulse bg-zinc-800/70" />

        {/* Right vertical action stack */}
        <div className="absolute right-3 bottom-24 flex flex-col items-center gap-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <div className="h-10 w-10 animate-pulse rounded-full bg-zinc-700/80" />
              <div className="h-2.5 w-6 animate-pulse rounded bg-zinc-700/80" />
            </div>
          ))}
        </div>

        {/* Bottom-left author, title, tags */}
        <div className="absolute right-16 bottom-6 left-4 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 animate-pulse rounded-full bg-zinc-700/80" />
            <div className="h-3.5 w-28 animate-pulse rounded bg-zinc-700/80" />
          </div>
          <div className="h-4 w-3/4 animate-pulse rounded bg-zinc-700/80" />
          <div className="h-3 w-1/2 animate-pulse rounded bg-zinc-700/80" />
        </div>
      </div>
    </div>
  );
}
