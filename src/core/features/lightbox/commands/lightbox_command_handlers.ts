import { CommandHandlers } from "@/core/ui/key_bindings/command_handlers";
import { FullscreenToggle } from "@/core/features/lightbox/fullscreen_toggle";
import { LightboxActions } from "@/core/features/lightbox/lightbox_actions";
import { LightboxAutoplay } from "@/core/features/lightbox/autoplay/lightbox_autoplay";
import { LightboxCloser } from "@/core/features/lightbox/close_morph/lightbox_closer";
import { LightboxCommand } from "@/core/features/lightbox/commands/lightbox_command";
import { LightboxDetails } from "@/core/features/lightbox/details/lightbox_details";
import { LightboxFavorite } from "@/core/features/lightbox/favorite/lightbox_favorite";
import { LightboxNavigation } from "@/core/features/lightbox/navigation/lightbox_navigation";
import { LightboxVideoPlayer } from "@/core/features/lightbox/media/lightbox_video_player";
import { LightboxZoom } from "@/core/features/lightbox/zoom/lightbox_zoom";
import { MediaItem } from "@/core/domain/media/media_item";

export interface LightboxCommandHandlersDependencies<T extends MediaItem> {
  lightboxNavigation: Pick<LightboxNavigation<T>, "currentItem" | "goToNext" | "goToPrevious">;
  lightboxVideoPlayer: Pick<LightboxVideoPlayer, "togglePause" | "toggleMute">;
  fullscreenToggle: Pick<FullscreenToggle, "toggle">;
  lightboxZoom: Pick<LightboxZoom, "isZoomed" | "toggle" | "zoomOut">;
  lightboxAutoplay: Pick<LightboxAutoplay, "toggle">;
  lightboxCloser: Pick<LightboxCloser<T>, "close">;
  lightboxActions: LightboxActions;
  lightboxDetails?: Pick<LightboxDetails<T>, "isOpen">;
  lightboxFavorite?: Pick<LightboxFavorite<T>, "add">;
}

export function createLightboxCommandHandlers<T extends MediaItem>(dependencies: LightboxCommandHandlersDependencies<T>): CommandHandlers<LightboxCommand> {
  const {
    lightboxNavigation, lightboxVideoPlayer, fullscreenToggle, lightboxZoom, lightboxAutoplay,
    lightboxCloser, lightboxActions, lightboxDetails, lightboxFavorite
  } = dependencies;
  const withCurrentItem = (run: (item: T) => void) => (): void => {
    const item = lightboxNavigation.currentItem.peek();

    if (item !== undefined) {
      run(item);
    }
  };
  return {
    showNext: (): void => {
      lightboxNavigation.goToNext().catch(console.error);
    },
    showPrevious: (): void => {
      lightboxNavigation.goToPrevious().catch(console.error);
    },
    toggleAutoplay: (): void => lightboxAutoplay.toggle(),
    togglePause: (): void => lightboxVideoPlayer.togglePause(),
    toggleMute: (): void => lightboxVideoPlayer.toggleMute(),
    toggleFullscreen: (): void => fullscreenToggle.toggle(),
    toggleZoom: (): void => lightboxZoom.toggle(),
    toggleDetails: (): void => lightboxDetails?.isOpen.set(!lightboxDetails.isOpen.peek()),
    dismiss: (): void => (lightboxZoom.isZoomed.peek() ? lightboxZoom.zoomOut() : lightboxCloser.close()),
    download: withCurrentItem(item => lightboxActions.download(item)),
    openPostPage: withCurrentItem(item => lightboxActions.openPostPage(item)),
    openOriginal: withCurrentItem(item => lightboxActions.openOriginal(item)),
    copyId: withCurrentItem(item => lightboxActions.copyId(item)),
    close: (): void => lightboxCloser.close(),
    addFavorite: withCurrentItem(item => lightboxFavorite?.add(item))
  };
}
