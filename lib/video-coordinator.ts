/**
 * Coordinateur léger pour éviter que plusieurs vidéos HTML5 du feed
 * ne décodent et jouent simultanément (CPU/GPU/bande passante mobile).
 */
let activeVideoEl: HTMLVideoElement | null = null;

export function requestFeedVideoPlay(video: HTMLVideoElement): void {
  if (activeVideoEl && activeVideoEl !== video) {
    activeVideoEl.pause();
  }
  activeVideoEl = video;
  void video.play().catch((error: unknown) => {
    if (error instanceof DOMException && error.name === "AbortError") return;
    const errorName = error instanceof Error ? error.name : "UnknownError";
    console.error("Feed video playback failed", errorName);
  });
}

export function releaseFeedVideoPlay(video: HTMLVideoElement): void {
  video.pause();
  if (activeVideoEl === video) {
    activeVideoEl = null;
  }
}
