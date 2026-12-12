import { Child, currentDocument, h } from "@/core/ui/h/h";
import { DEFAULT_LIGHTBOX_CLOSER_CONFIGURATION, LightboxCloser } from "@/core/features/lightbox/close_morph/lightbox_closer";
import { LIGHTBOX_COMMAND_DEFINITIONS, LightboxCommand } from "@/core/features/lightbox/commands/lightbox_command";
import { LightboxOverlayDependencies, composeLightboxOverlay } from "@/core/features/lightbox/overlay/lightbox_overlay_composer";
import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { FullscreenToggle } from "@/core/features/lightbox/fullscreen_toggle";
import { KeyBindings } from "@/core/ui/key_bindings/key_bindings";
import { LightboxActions } from "@/core/features/lightbox/lightbox_actions";
import { LightboxAutoplay } from "@/core/features/lightbox/autoplay/lightbox_autoplay";
import { LightboxButton } from "@/core/features/lightbox/overlay/lightbox_button";
import { LightboxDecodeSize } from "@/core/features/lightbox/media/image/lightbox_decode_size";
import { LightboxDetails } from "@/core/features/lightbox/details/lightbox_details";
import { LightboxDetailsPanel } from "@/core/features/lightbox/details/lightbox_details_panel";
import { LightboxDialog } from "@/core/features/lightbox/dialog/lightbox_dialog";
import { LightboxFavorite } from "@/core/features/lightbox/lightbox_favorite";
import { LightboxFrame } from "@/core/features/lightbox/dialog/lightbox_frame";
import { LightboxGif } from "@/core/features/lightbox/media/gif/lightbox_gif";
import { LightboxGifCache } from "@/core/features/lightbox/media/gif/lightbox_gif_cache";
import { LightboxImage } from "@/core/features/lightbox/media/image/lightbox_image";
import { LightboxImageCache } from "@/core/features/lightbox/media/image/lightbox_image_cache";
import { LightboxMinimap } from "@/core/features/lightbox/zoom/lightbox_minimap";
import { LightboxNavigation } from "@/core/features/lightbox/navigation/lightbox_navigation";
import { LightboxOverlayVisibility } from "@/core/features/lightbox/overlay/lightbox_overlay_visibility";
import { LightboxPlaceholder } from "@/core/features/lightbox/media/lightbox_placeholder";
import { LightboxPreferences } from "@/core/features/lightbox/lightbox_preferences";
import { LightboxStage } from "@/core/features/lightbox/media/lightbox_stage";
import { LightboxVideo } from "@/core/features/lightbox/media/video/lightbox_video";
import { LightboxVideoPlayer } from "@/core/features/lightbox/media/video/lightbox_video_player";
import { LightboxViewport } from "@/core/features/lightbox/zoom/lightbox_viewport";
import { LightboxZoom } from "@/core/features/lightbox/zoom/lightbox_zoom";
import { LightboxZoomChip } from "@/core/features/lightbox/zoom/lightbox_zoom_chip";
import { LightboxZoomMotion } from "@/core/features/lightbox/zoom/lightbox_zoom_motion";
import { LightboxZoomableImage } from "@/core/features/lightbox/zoom/lightbox_zoomable_image";
import { MediaItem } from "@/core/domain/media/media_item";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { Occurrence } from "@/core/utils/reactive/occurrence";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { Scheduler } from "@/core/utils/time/scheduler";
import { Size } from "@/core/utils/geometry/size";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { createLightboxCommandHandlers } from "@/core/features/lightbox/commands/lightbox_command_handlers";
import { createLightboxMouseListeners } from "@/core/features/lightbox/commands/lightbox_mouse_listeners";
import { formatLightboxCommandTitle } from "@/core/features/lightbox/commands/lightbox_command_title_formatter";
import { limitLightboxCommandHandlers } from "@/core/features/lightbox/commands/lightbox_command_handlers_limiter";
import { listPinnedItems } from "@/core/features/lightbox/media/preloading/pinned_items_lister";
import { listenForKeyBindings } from "@/core/ui/key_bindings/key_bindings_listener";
import { onCleanup } from "@/core/utils/reactive/scope";

const IMAGE_CAPACITY = 16;
const IMAGE_BYTE_LIMIT = 200 * 1_024 * 1_024;
const IMAGE_RESIZE_QUALITY: ResizeQuality = "low";
const FRAME_SIZE_SETTLE_DELAY = 150;
const GIF_CAPACITY = 3;
const VIDEO_CAPACITY = 5;
const OVERLAY_IDLE_DELAY = 750;
const OVERLAY_LEAVE_DELAY = 1_000;
const ZOOM_MINIMUM_SCALE = 2;
const ZOOM_MAXIMUM_SCALE = 8;
const ZOOM_SETTLE_DELAY = 200;
const AUTOPLAY_INTERVAL = 3_000;
const MORPH_DURATION = 250;

export interface LightboxDialogDependencies<T extends MediaItem> {
  scheduler: Pick<Scheduler, "schedule" | "requestFrame">;
  sizeObserver: SizeObserver;
  viewport: Pick<Viewport, "readDevicePixelRatio" | "readSize">;
  remoteMedia: Pick<RemoteMedia, "resolvePreviewUrl" | "resolveOriginalUrl" | "decodeImage" | "loadOriginal">;
  mediaResolver: Pick<MediaResolver, "resolve" | "readResolved" | "readMedia">;
  lightboxActions: LightboxActions;
  lightboxNavigation: Pick<LightboxNavigation<T>, "isOpen" | "currentItem" | "position" | "sequence" | "goToNext" | "goToPrevious" | "close">;
  retainedItems: Readable<readonly T[]>;
  prefetchedItems: Readable<readonly T[]>;
  lightboxPreferences: LightboxPreferences;
  lightboxKeyBindings: Readable<KeyBindings<LightboxCommand>>;
  locateItem: (item: T) => Element | undefined;
  closeRequested: Occurrence<void>;
  isMorphing: Pick<Signal<boolean>, "value">;
  lightboxDetails?: LightboxDetails<T>;
  lightboxFavorite?: LightboxFavorite<T>;
  createTopStartChild?: (currentItem: Readable<T | undefined>) => Child;
  listMoreMenuItems?: LightboxOverlayDependencies<T>["listMoreMenuItems"];
}

export function composeLightboxDialog<T extends MediaItem>(dependencies: LightboxDialogDependencies<T>): HTMLElement {
  const { scheduler, sizeObserver, viewport, remoteMedia, mediaResolver, lightboxActions, lightboxNavigation, retainedItems, prefetchedItems } = dependencies;
  const { lightboxPreferences, lightboxKeyBindings, locateItem, closeRequested, isMorphing, lightboxDetails, lightboxFavorite } = dependencies;
  const { createTopStartChild, listMoreMenuItems } = dependencies;
  const { mode, volume, muted } = lightboxPreferences;
  const simple = computed(() => mode.value === "simple");
  const pinnedItems = computed(() => listPinnedItems(retainedItems.value, prefetchedItems.value, {
    shown: lightboxNavigation.isOpen.value || isMorphing.value
  }));

  effect(() => {
    const currentItem = lightboxNavigation.currentItem.value;

    mediaResolver.resolve(currentItem === undefined ? pinnedItems.value : [currentItem, ...pinnedItems.value]);
  });
  const frameSize = new Signal<Size>({ width: 0, height: 0 });
  const lightboxDecodeSize = new LightboxDecodeSize({ settleDelay: FRAME_SIZE_SETTLE_DELAY }, { scheduler, viewport, frameSize });
  const lightboxImageCache = new LightboxImageCache(
    { capacity: IMAGE_CAPACITY, byteLimit: IMAGE_BYTE_LIMIT, resizeQuality: IMAGE_RESIZE_QUALITY },
    { decodeSize: lightboxDecodeSize.size, remoteMedia, mediaResolver, currentItem: lightboxNavigation.currentItem, pinnedItems }
  );
  const lightboxVideoPlayer = new LightboxVideoPlayer(
    { capacity: VIDEO_CAPACITY },
    { remoteMedia, mediaResolver, currentItem: lightboxNavigation.currentItem, pinnedItems, volume, muted }
  );
  const lightboxGifCache = new LightboxGifCache(
    { capacity: GIF_CAPACITY },
    { remoteMedia, mediaResolver, currentItem: lightboxNavigation.currentItem, pinnedItems }
  );
  const lightboxStage = new LightboxStage<T>({
    decodedLightboxImage: lightboxImageCache.decodedLightboxImage, gif: lightboxGifCache.gif, video: lightboxVideoPlayer.video,
    remoteMedia, mediaResolver, currentItem: lightboxNavigation.currentItem
  });
  const lightboxOverlayVisibility = new LightboxOverlayVisibility({ idleDelay: OVERLAY_IDLE_DELAY, leaveDelay: OVERLAY_LEAVE_DELAY }, scheduler);
  let frame: HTMLElement | undefined;
  const fullscreenToggle = new FullscreenToggle({ ownerDocument: currentDocument(), requestFullscreen: (): Promise<void> => frame!.requestFullscreen() });
  const lightboxZoom = new LightboxZoom(
    { minimumScale: ZOOM_MINIMUM_SCALE, maximumScale: ZOOM_MAXIMUM_SCALE },
    { frameSize, currentItem: lightboxNavigation.currentItem, mediaSize: lightboxStage.mediaSize, enabled: computed(() => !simple.value) }
  );
  const lightboxZoomMotion = new LightboxZoomMotion({ settleDelay: ZOOM_SETTLE_DELAY }, { scheduler, lightboxZoom });
  const lightboxZoomableImage = new LightboxZoomableImage({
    remoteMedia, mediaResolver, currentItem: lightboxNavigation.currentItem,
    canLoad: computed(() => lightboxStage.image.value !== undefined), shown: lightboxZoomMotion.hasSettledSinceZoom
  });
  const isMoreMenuOpen = new Signal(false);
  const lightboxAutoplay = new LightboxAutoplay({ interval: AUTOPLAY_INTERVAL }, {
    scheduler, lightboxNavigation, video: lightboxVideoPlayer.video,
    canCountDown: computed(() => lightboxStage.mediaSize.value !== undefined && !lightboxZoom.isZoomed.value && !isMoreMenuOpen.value)
  });
  const lightboxCloser = new LightboxCloser<T>(DEFAULT_LIGHTBOX_CLOSER_CONFIGURATION, {
    scheduler, viewport, lightboxNavigation, locateItem, isMorphing,
    shownMedia: computed(() => lightboxZoomableImage.element.value ?? lightboxStage.shownMedia.value),
    morphDuration: computed(() => MORPH_DURATION),
    canMorph: computed(() => !simple.value && !fullscreenToggle.inFullscreen.value && !lightboxZoom.isZoomed.value)
  });
  const handlers = limitLightboxCommandHandlers(createLightboxCommandHandlers({
    lightboxNavigation, lightboxVideoPlayer, fullscreenToggle, lightboxZoom,
    lightboxAutoplay, lightboxCloser, lightboxActions, lightboxDetails, lightboxFavorite
  }), simple);
  const createLightboxCommandButton: LightboxOverlayDependencies<T>["createLightboxCommandButton"] = (lightboxCommand, {
    icon, label = LIGHTBOX_COMMAND_DEFINITIONS[lightboxCommand].label, pressed
  }) => h(LightboxButton, {
    icon, label, pressed, onClick: handlers[lightboxCommand],
    title: computed(() => formatLightboxCommandTitle(lightboxCommand, lightboxKeyBindings.value, typeof label === "string" ? label : label.value))
  });

  effect(() => {
    if (!lightboxNavigation.isOpen.value) {
      fullscreenToggle.exit();
    }
  });
  effect(() => {
    void lightboxZoom.view.value;

    if (lightboxNavigation.isOpen.peek()) {
      lightboxOverlayVisibility.wake();
    }
  });
  const lightboxDetailsChild = lightboxDetails?.createChild(lightboxNavigation.currentItem);
  const lightboxDialog = h(LightboxDialog, {
    isOpen: lightboxNavigation.isOpen, simple, detailsOpen: lightboxDetails?.isOpen, lightboxOverlayVisibility, handlers,
    lightboxMouseListeners: createLightboxMouseListeners(handlers),
    renderFrame: onMediaFocus => (frame = h(LightboxFrame, {
      contentChild: [
        h(LightboxViewport, {
          zoom: lightboxZoom, sizeObserver, handlers, isMoving: lightboxZoomMotion.isMoving,
          closesOnPress: computed(() => simple.value && lightboxVideoPlayer.video.value === undefined),
          contentChild: [
            h(LightboxPlaceholder, { src: lightboxStage.shownPlaceholderUrl }),
            h(LightboxImage, { element: computed(() => lightboxZoomableImage.element.value ?? lightboxStage.image.value) }),
            h(LightboxGif, { element: lightboxGifCache.gif }),
            h(LightboxVideo, { element: lightboxVideoPlayer.video, onClick: handlers.togglePause, onFocusIn: onMediaFocus })
          ]
        }),
        composeLightboxOverlay({
          visibility: lightboxOverlayVisibility, lightboxNavigation, lightboxVideoPlayer, lightboxZoom, lightboxAutoplay, fullscreenToggle, muted,
          lightboxKeyBindings, handlers, createLightboxCommandButton, lightboxDetails, lightboxFavorite,
          topStartChild: createTopStartChild?.(lightboxNavigation.currentItem), listMoreMenuItems,
          onMoreMenuOpenChange: isOpen => (isMoreMenuOpen.value = isOpen)
        }),
        h(LightboxZoomChip, { pixelScale: lightboxZoom.pixelScale }),
        h(LightboxMinimap, { previewUrl: lightboxStage.previewUrl, lightboxZoom }),
        lightboxDetails === undefined ? undefined : h(LightboxDetailsPanel, {
          isOpen: lightboxDetails.isOpen, contentChild: lightboxDetailsChild,
          onPointerenter: () => lightboxOverlayVisibility.hold(), onPointerleave: () => lightboxOverlayVisibility.release()
        })
      ]
    }))
  });

  onCleanup(closeRequested.on(() => lightboxCloser.close()));
  onCleanup(listenForKeyBindings(
    { keyBindings: lightboxKeyBindings, commandDefinitionByCommand: LIGHTBOX_COMMAND_DEFINITIONS },
    { target: lightboxDialog, handlers }
  ));
  return lightboxDialog;
}
