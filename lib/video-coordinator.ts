/**
 * Coordinateur léger pour éviter que plusieurs vidéos HTML5 du feed
 * ne décodent et jouent simultanément (CPU/GPU/bande passante mobile).
 */
let activeVideoEl: HTMLVideoElement | null = null;

export function requestFeedVideoPlay(video: HTMLVideoElement): void {
  if (activeVideoEl && activeVideoEl !== video) {
    try {
      activeVideoEl.pause();
    } catch {
      // Ignorer erreur navigateur
    }
  }
  activeVideoEl = video;
  video.play().catch(() => {});
}

export function releaseFeedVideoPlay(video: HTMLVideoElement): void {
  try {
    video.pause();
  } catch {
    // Ignorer erreur navigateur
  }
  if (activeVideoEl === video) {
    activeVideoEl = null;
  }
}
