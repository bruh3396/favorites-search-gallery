import { LightboxCommand } from "@/core/features/lightbox/desktop/commands/lightbox_command";

export const LIGHTBOX_COMMAND_SECTION = {
  title: "Gallery",
  lightboxCommands: [
    "showNext", "showPrevious", "togglePause", "toggleMute", "toggleAutoplay", "toggleZoom", "toggleFullscreen",
    "toggleDetails", "addFavorite", "openPostPage", "openOriginal", "download", "copyId", "dismiss", "close"
  ]
} as const satisfies { title: string; lightboxCommands: readonly LightboxCommand[] };
