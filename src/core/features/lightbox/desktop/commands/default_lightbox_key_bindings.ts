import { LightboxCommand } from "@/core/features/lightbox/desktop/commands/lightbox_command";

export const DEFAULT_LIGHTBOX_KEY_BINDINGS = {
  showNext: ["ArrowRight", "d"],
  showPrevious: ["ArrowLeft", "a"],
  close: ["Backspace", "Delete"],
  dismiss: ["Escape"],
  togglePause: [" ", "k"],
  toggleMute: ["m"],
  toggleFullscreen: ["f"],
  toggleZoom: ["z"],
  toggleAutoplay: ["p"],
  toggleDetails: ["i", "q"],
  addFavorite: ["e"],
  openPostPage: ["g"],
  openOriginal: ["o"],
  download: ["s"],
  copyId: ["c"]
} as const satisfies Record<LightboxCommand, readonly string[]>;
