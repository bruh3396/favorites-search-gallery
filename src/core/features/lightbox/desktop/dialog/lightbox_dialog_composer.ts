import { Child, currentDocument, h } from "@/core/ui/h/h";
import { DEFAULT_LIGHTBOX_CLOSER_CONFIGURATION, LightboxCloser } from "@/core/features/lightbox/closing/lightbox_closer";
import { LIGHTBOX_COMMAND_DEFINITIONS, LightboxCommand } from "@/core/features/lightbox/desktop/commands/lightbox_command";
import { LightboxOverlayDependencies, composeLightboxOverlay } from "@/core/features/lightbox/desktop/overlay/lightbox_overlay_composer";
import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { FullscreenToggle } from "@/core/features/lightbox/desktop/fullscreen_toggle";
import { KeyBindings } from "@/core/ui/key_bindings/key_bindings";
import { Lightbox } from "@/core/features/lightbox/lightbox";
import { LightboxActions } from "@/core/features/lightbox/lightbox_actions";
import { LightboxAutoplay } from "@/core/features/lightbox/autoplay/lightbox_autoplay";
import { LightboxButton } from "@/core/features/lightbox/desktop/overlay/lightbox_button";
import { LightboxDetails } from "@/core/features/lightbox/details/lightbox_details";
import { LightboxDetailsPanel } from "@/core/features/lightbox/desktop/details/lightbox_details_panel";
import { LightboxDialog } from "@/core/features/lightbox/desktop/dialog/lightbox_dialog";
import { LightboxFavorite } from "@/core/features/lightbox/lightbox_favorite";
import { LightboxFrame } from "@/core/features/lightbox/desktop/dialog/lightbox_frame";
import { LightboxGif } from "@/core/features/lightbox/stage/gif/lightbox_gif";
import { LightboxImage } from "@/core/features/lightbox/stage/image/lightbox_image";
import { LightboxMinimap } from "@/core/features/lightbox/desktop/zoom/lightbox_minimap";
import { LightboxOverlayVisibility } from "@/core/features/lightbox/desktop/overlay/lightbox_overlay_visibility";
import { LightboxPlaceholder } from "@/core/features/lightbox/stage/lightbox_placeholder";
import { LightboxPreferences } from "@/core/features/lightbox/lightbox_preferences";
import { LightboxVideo } from "@/core/features/lightbox/stage/video/lightbox_video";
import { LightboxViewport } from "@/core/features/lightbox/desktop/zoom/lightbox_viewport";
import { LightboxZoom } from "@/core/features/lightbox/desktop/zoom/lightbox_zoom";
import { LightboxZoomChip } from "@/core/features/lightbox/desktop/zoom/lightbox_zoom_chip";
import { LightboxZoomMotion } from "@/core/features/lightbox/desktop/zoom/lightbox_zoom_motion";
import { LightboxZoomableImage } from "@/core/features/lightbox/desktop/zoom/lightbox_zoomable_image";
import { MediaItem } from "@/core/domain/media/media_item";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { Scheduler } from "@/core/utils/time/scheduler";
import { Size } from "@/core/utils/geometry/size";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { createLightboxCommandHandlers } from "@/core/features/lightbox/desktop/commands/lightbox_command_handlers";
import { createLightboxMouseListeners } from "@/core/features/lightbox/desktop/commands/lightbox_mouse_listeners";
import { formatLightboxCommandTitle } from "@/core/features/lightbox/desktop/commands/lightbox_command_title_formatter";
import { limitLightboxCommandHandlers } from "@/core/features/lightbox/desktop/commands/lightbox_command_handlers_limiter";
import { listenForKeyBindings } from "@/core/ui/key_bindings/key_bindings_listener";
import { onCleanup } from "@/core/utils/reactive/scope";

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
  viewport: Pick<Viewport, "readDevicePixelRatio">;
  remoteMedia: Pick<RemoteMedia, "loadOriginal">;
  mediaResolver: Pick<MediaResolver, "readMedia">;
  lightbox: Pick<
    Lightbox<T>,
    "isOpen" | "currentItem" | "position" | "sequence" | "goToNext" | "goToPrevious" | "closeNow" | "handleClose" | "isMorphing" | "createStage"
  >;
  lightboxActions: LightboxActions;
  lightboxPreferences: LightboxPreferences;
  lightboxKeyBindings: Readable<KeyBindings<LightboxCommand>>;
  locateItem: (item: T) => Element | undefined;
  lightboxDetails?: LightboxDetails<T>;
  lightboxFavorite?: LightboxFavorite<T>;
  createTopStartChild?: (currentItem: Readable<T | undefined>) => Child;
  listMoreMenuItems?: LightboxOverlayDependencies<T>["listMoreMenuItems"];
}

export function composeLightboxDialog<T extends MediaItem>(dependencies: LightboxDialogDependencies<T>): HTMLElement {
  const { scheduler, sizeObserver, viewport, remoteMedia, mediaResolver, lightbox, lightboxActions, lightboxPreferences, lightboxKeyBindings } = dependencies;
  const { locateItem, lightboxDetails, lightboxFavorite, createTopStartChild, listMoreMenuItems } = dependencies;
  const { mode, muted } = lightboxPreferences;
  const simple = computed(() => mode.value === "simple");
  const frameSize = new Signal<Size>({ width: 0, height: 0 });
  const lightboxStage = lightbox.createStage(frameSize);
  const lightboxOverlayVisibility = new LightboxOverlayVisibility({ idleDelay: OVERLAY_IDLE_DELAY, leaveDelay: OVERLAY_LEAVE_DELAY }, scheduler);
  let frame: HTMLElement | undefined;
  const fullscreenToggle = new FullscreenToggle({ ownerDocument: currentDocument(), requestFullscreen: (): Promise<void> => frame!.requestFullscreen() });
  const lightboxZoom = new LightboxZoom(
    { minimumScale: ZOOM_MINIMUM_SCALE, maximumScale: ZOOM_MAXIMUM_SCALE },
    { frameSize, currentItem: lightbox.currentItem, mediaSize: lightboxStage.mediaSize, enabled: computed(() => !simple.value) }
  );
  const lightboxZoomMotion = new LightboxZoomMotion({ settleDelay: ZOOM_SETTLE_DELAY }, { scheduler, lightboxZoom });
  const lightboxZoomableImage = new LightboxZoomableImage({
    remoteMedia, mediaResolver, currentItem: lightbox.currentItem,
    canLoad: computed(() => lightboxStage.currentSlide.image.value !== undefined), shown: lightboxZoomMotion.hasSettledSinceZoom
  });
  const isMoreMenuOpen = new Signal(false);
  const lightboxAutoplay = new LightboxAutoplay({ interval: AUTOPLAY_INTERVAL }, {
    scheduler, lightbox, video: lightboxStage.currentSlide.video,
    canCountDown: computed(() => lightboxStage.mediaSize.value !== undefined && !lightboxZoom.isZoomed.value && !isMoreMenuOpen.value)
  });
  const lightboxCloser = new LightboxCloser<T>(DEFAULT_LIGHTBOX_CLOSER_CONFIGURATION, {
    scheduler, viewport, lightbox, locateItem, isMorphing: lightbox.isMorphing,
    shownMedia: computed(() => lightboxZoomableImage.element.value ?? lightboxStage.shownMedia.value),
    morphDuration: computed(() => MORPH_DURATION),
    canMorph: computed(() => !simple.value && !fullscreenToggle.inFullscreen.value && !lightboxZoom.isZoomed.value)
  });
  const handlers = limitLightboxCommandHandlers(createLightboxCommandHandlers({
    lightbox, lightboxStage, fullscreenToggle, lightboxZoom,
    lightboxAutoplay, lightboxCloser, lightboxActions, lightboxDetails, lightboxFavorite
  }), simple);
  const createLightboxCommandButton: LightboxOverlayDependencies<T>["createLightboxCommandButton"] = (lightboxCommand, {
    icon, label = LIGHTBOX_COMMAND_DEFINITIONS[lightboxCommand].label, pressed
  }) => h(LightboxButton, {
    icon, label, pressed, onClick: handlers[lightboxCommand],
    title: computed(() => formatLightboxCommandTitle(lightboxCommand, lightboxKeyBindings.value, typeof label === "string" ? label : label.value))
  });

  effect(() => {
    if (!lightbox.isOpen.value) {
      fullscreenToggle.exit();
    }
  });
  effect(() => {
    void lightboxZoom.view.value;

    if (lightbox.isOpen.peek()) {
      lightboxOverlayVisibility.wake();
    }
  });
  const lightboxDetailsChild = lightboxDetails?.createChild(lightbox.currentItem);
  const lightboxDialog = h(LightboxDialog, {
    isOpen: lightbox.isOpen, simple, detailsOpen: lightboxDetails?.isOpen, lightboxOverlayVisibility, handlers,
    lightboxMouseListeners: createLightboxMouseListeners(handlers),
    renderFrame: onMediaFocus => (frame = h(LightboxFrame, {
      contentChild: [
        h(LightboxViewport, {
          zoom: lightboxZoom, sizeObserver, handlers, isMoving: lightboxZoomMotion.isMoving,
          closesOnPress: computed(() => simple.value && lightboxStage.currentSlide.video.value === undefined),
          contentChild: [
            h(LightboxPlaceholder, { src: lightboxStage.currentSlide.placeholderUrl }),
            h(LightboxImage, { element: computed(() => lightboxZoomableImage.element.value ?? lightboxStage.currentSlide.image.value) }),
            h(LightboxGif, { element: lightboxStage.currentSlide.gif }),
            h(LightboxVideo, { element: lightboxStage.currentSlide.video, onClick: handlers.togglePause, onFocusIn: onMediaFocus })
          ]
        }),
        composeLightboxOverlay({
          visibility: lightboxOverlayVisibility, lightbox, lightboxStage, lightboxZoom, lightboxAutoplay, fullscreenToggle, muted,
          lightboxKeyBindings, handlers, createLightboxCommandButton, lightboxDetails, lightboxFavorite,
          topStartChild: createTopStartChild?.(lightbox.currentItem), listMoreMenuItems,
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

  onCleanup(lightbox.handleClose(() => lightboxCloser.close()));
  onCleanup(listenForKeyBindings(
    { keyBindings: lightboxKeyBindings, commandDefinitionByCommand: LIGHTBOX_COMMAND_DEFINITIONS },
    { target: lightboxDialog, handlers }
  ));
  return lightboxDialog;
}
