import { Child, h } from "@/core/ui/h/h";
import { DEFAULT_LIGHTBOX_CLOSER_CONFIGURATION, LightboxCloser } from "@/core/features/lightbox/closing/lightbox_closer";
import { DEFAULT_LIGHTBOX_SWIPE_CONFIGURATION, LightboxSwipe } from "@/core/features/lightbox/mobile/swipe/lightbox_swipe";
import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { BottomSheet } from "@/core/ui/components/mobile/bottom_sheet/bottom_sheet";
import { CircleButton } from "@/core/ui/components/mobile/circle_button/circle_button";
import { FloatingPill } from "@/core/ui/components/mobile/floating_pill/floating_pill";
import { Lightbox } from "@/core/features/lightbox/lightbox";
import { LightboxActions } from "@/core/features/lightbox/lightbox_actions";
import { LightboxAutoplay } from "@/core/features/lightbox/autoplay/lightbox_autoplay";
import { LightboxAutoplayBar } from "@/core/features/lightbox/autoplay/lightbox_autoplay_bar";
import { LightboxDetails } from "@/core/features/lightbox/details/lightbox_details";
import { LightboxFavorite } from "@/core/features/lightbox/lightbox_favorite";
import { LightboxGif } from "@/core/features/lightbox/stage/gif/lightbox_gif";
import { LightboxImage } from "@/core/features/lightbox/stage/image/lightbox_image";
import { LightboxPlaceholder } from "@/core/features/lightbox/stage/lightbox_placeholder";
import { LightboxPreferences } from "@/core/features/lightbox/lightbox_preferences";
import { LightboxSlide } from "@/core/features/lightbox/stage/lightbox_slide";
import { LightboxVideo } from "@/core/features/lightbox/stage/video/lightbox_video";
import { MediaItem } from "@/core/domain/media/media_item";
import { MobileLightboxDialog } from "@/core/features/lightbox/mobile/dialog/mobile_lightbox_dialog";
import { MobileLightboxMoreMenu } from "@/core/features/lightbox/mobile/overlay/mobile_lightbox_more_menu";
import { MobileLightboxPosition } from "@/core/features/lightbox/mobile/navigation/mobile_lightbox_position";
import { Scheduler } from "@/core/utils/time/scheduler";
import { Size } from "@/core/utils/geometry/size";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { onCleanup } from "@/core/utils/reactive/scope";

const AUTOPLAY_INTERVAL = 3_000;
const MORPH_DURATION = 250;

export interface MobileLightboxDialogDependencies<T extends MediaItem> {
  scheduler: Pick<Scheduler, "now" | "schedule" | "requestFrame">;
  sizeObserver: SizeObserver;
  viewport: Pick<Viewport, "readDevicePixelRatio">;
  lightbox: Pick<
    Lightbox<T>,
    "isOpen" | "currentItem" | "position" | "sequence" | "neighbors" | "goToNext" | "goToPrevious" | "closeNow" | "handleClose" | "isMorphing" | "createStage"
  >;
  lightboxActions: Pick<LightboxActions, "download" | "openOriginal" | "openPostPage">;
  lightboxPreferences: Pick<LightboxPreferences, "mode">;
  backStack: Pick<BackStack, "openLayer" | "back">;
  locateItem: (item: T) => Element | undefined;
  lightboxFavorite?: LightboxFavorite<T>;
  lightboxDetails?: Pick<LightboxDetails<T>, "createChild">;
  createTopAccessoryChild?: (currentItem: Readable<T | undefined>) => Child;
}

export function composeMobileLightboxDialog<T extends MediaItem>(dependencies: MobileLightboxDialogDependencies<T>): HTMLElement {
  const {
    scheduler, sizeObserver, viewport, lightbox, lightboxActions, lightboxPreferences, backStack, locateItem, lightboxFavorite, lightboxDetails,
    createTopAccessoryChild
  } = dependencies;
  const frameSize = new Signal<Size>({ width: 0, height: 0 });
  const lightboxStage = lightbox.createStage(frameSize);
  const isMenuOpen = new Signal(false);
  const isDetailsOpen = new Signal(false);
  const isChromeHidden = new Signal(false);
  const lightboxAutoplay = new LightboxAutoplay({ interval: AUTOPLAY_INTERVAL }, {
    scheduler, lightbox, video: lightboxStage.currentSlide.video,
    canCountDown: computed(() => lightboxStage.mediaSize.value !== undefined && !isMenuOpen.value && !isDetailsOpen.value)
  });
  const lightboxCloser = new LightboxCloser<T>(DEFAULT_LIGHTBOX_CLOSER_CONFIGURATION, {
    scheduler, viewport, lightbox, locateItem, isMorphing: lightbox.isMorphing,
    shownMedia: lightboxStage.shownMedia,
    morphDuration: computed(() => MORPH_DURATION),
    canMorph: computed(() => lightboxPreferences.mode.value !== "simple")
  });
  const lightboxSwipe = new LightboxSwipe(DEFAULT_LIGHTBOX_SWIPE_CONFIGURATION, {
    scheduler, frameSize,
    neighbors: lightbox.neighbors,
    goToNext: (): Promise<void> => lightbox.goToNext(),
    goToPrevious: (): Promise<void> => lightbox.goToPrevious(),
    close: (): void => backStack.back(),
    onTap: (): void => {
      if (lightboxAutoplay.isPlaying.peek()) {
        lightboxAutoplay.toggle();
      } else {
        isChromeHidden.value = !isChromeHidden.peek();
      }
    }
  });
  const withCurrentItem = (act: (item: T) => void) => (): void => {
    const currentItem = lightbox.currentItem.peek();

    backStack.back();

    if (currentItem !== undefined) {
      act(currentItem);
    }
  };
  const renderSlide = (lightboxSlide: LightboxSlide): Child => [
    h(LightboxPlaceholder, { src: lightboxSlide.placeholderUrl }),
    h(LightboxImage, { element: lightboxSlide.image }),
    h(LightboxGif, { element: lightboxSlide.gif }),
    h(LightboxVideo, { element: lightboxSlide.video })
  ];
  const isFavorited = computed(() => {
    const currentItem = lightbox.currentItem.value;
    return currentItem !== undefined && lightboxFavorite?.isFavorited(currentItem) === true;
  });

  effect(() => {
    if (lightbox.isOpen.value) {
      isChromeHidden.value = false;
      lightboxSwipe.reset();
    }
  });
  onCleanup(lightbox.handleClose(() => lightboxCloser.close()));
  return h(MobileLightboxDialog, {
    isOpen: lightbox.isOpen,
    isBare: computed(() => isChromeHidden.value || lightboxAutoplay.isPlaying.value),
    lightboxSwipe,
    pageGap: DEFAULT_LIGHTBOX_SWIPE_CONFIGURATION.pageGap,
    sizeObserver,
    previousChild: renderSlide(lightboxStage.previousSlide),
    stageChild: renderSlide(lightboxStage.currentSlide),
    nextChild: renderSlide(lightboxStage.nextSlide),
    topEdgeChild: h(LightboxAutoplayBar, { countdown: lightboxAutoplay.countdown }),
    topStartChild: [
      h(FloatingPill, {}, h(CircleButton, { icon: "close", label: "Close", look: "plain", onClick: () => backStack.back() })),
      lightboxDetails === undefined ? undefined : h(FloatingPill, {}, h(CircleButton, {
        icon: "info", label: "Details", look: "plain", onClick: () => backStack.openLayer(isDetailsOpen)
      }))
    ],
    topCenterChild: h(MobileLightboxPosition<T>, { position: lightbox.position, mediaSequence: lightbox.sequence }),
    topAccessoryChild: createTopAccessoryChild?.(lightbox.currentItem),
    topEndChild: [
      lightboxFavorite === undefined ? undefined : h(FloatingPill, {}, h(CircleButton, {
        icon: computed(() => (isFavorited.value ? "heartFilled" : "heartPlus")),
        label: computed(() => (isFavorited.value ? "Favorited" : "Add Favorite")),
        look: "plain",
        onClick: (): void => {
          const currentItem = lightbox.currentItem.peek();

          if (currentItem !== undefined) {
            lightboxFavorite.add(currentItem);
          }
        }
      })),
      h(FloatingPill, {}, h(CircleButton, { icon: "more", label: "More", look: "plain", onClick: () => backStack.openLayer(isMenuOpen) }))
    ],
    children: [
      h(BottomSheet, {
        label: "More", material: "neutral", open: isMenuOpen, close: () => backStack.back(), scheduler
      }, h(MobileLightboxMoreMenu, {
        download: withCurrentItem(item => lightboxActions.download(item)),
        openOriginal: withCurrentItem(item => lightboxActions.openOriginal(item)),
        openPostPage: withCurrentItem(item => lightboxActions.openPostPage(item)),
        startSlideshow: (): void => {
          backStack.back();

          if (!lightboxAutoplay.isPlaying.peek()) {
            lightboxAutoplay.toggle();
          }
        }
      })),
      lightboxDetails === undefined ? undefined : h(BottomSheet, {
        label: "Details", material: "neutral", open: isDetailsOpen, close: () => backStack.back(), scheduler
      }, lightboxDetails.createChild(lightbox.currentItem))
    ],
    onFrameResize: (size): void => {
      frameSize.value = { width: size.width, height: size.height };
    }
  });
}
