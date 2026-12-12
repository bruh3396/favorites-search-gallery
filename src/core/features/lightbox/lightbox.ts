import { LightboxDialogDependencies, composeLightboxDialog } from "@/core/features/lightbox/dialog/lightbox_dialog_composer";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { Child } from "@/core/ui/h/h";
import { Emitter } from "@/core/utils/reactive/emitter";
import { KeyBindings } from "@/core/ui/key_bindings/key_bindings";
import { LightboxActions } from "@/core/features/lightbox/lightbox_actions";
import { LightboxCommand } from "@/core/features/lightbox/commands/lightbox_command";
import { LightboxDetails } from "@/core/features/lightbox/details/lightbox_details";
import { LightboxFavorite } from "@/core/features/lightbox/lightbox_favorite";
import { LightboxNavigation } from "@/core/features/lightbox/navigation/lightbox_navigation";
import { LightboxPreferences } from "@/core/features/lightbox/lightbox_preferences";
import { LightboxPrefetchList } from "@/core/features/lightbox/media/preloading/lightbox_prefetch_list";
import { LightboxRetentionList } from "@/core/features/lightbox/media/preloading/lightbox_retention_list";
import { MediaItem } from "@/core/domain/media/media_item";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { MediaSequence } from "@/core/features/lightbox/navigation/media_sequence";
import { Occurrence } from "@/core/utils/reactive/occurrence";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { Scheduler } from "@/core/utils/time/scheduler";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { hasMedia } from "@/core/domain/media/media";
import { onCleanup } from "@/core/utils/reactive/scope";

const SETTLE_DELAY = 75;
const RETENTION_CAPACITY = 12;
const PREFETCH_CAPACITY = 3;

export interface LightboxDependencies<T extends MediaItem> {
  scheduler: Pick<Scheduler, "schedule" | "requestFrame">;
  sizeObserver: SizeObserver;
  viewport: Pick<Viewport, "readDevicePixelRatio" | "readSize">;
  remoteMedia: Pick<RemoteMedia, "resolvePreviewUrl" | "resolveOriginalUrl" | "decodeImage" | "loadOriginal">;
  mediaResolver: Pick<MediaResolver, "resolve" | "readResolved" | "readMedia">;
  actions: LightboxActions;
  preferences: LightboxPreferences;
  lightboxKeyBindings: Readable<KeyBindings<LightboxCommand>>;
  locateItem: (item: T) => Element | undefined;
  details?: LightboxDetails<T>;
  favorite?: LightboxFavorite<T>;
  createTopStartChild?: (currentItem: Readable<T | undefined>) => Child;
  listMoreMenuItems?: LightboxDialogDependencies<T>["listMoreMenuItems"];
}

export interface Lightbox<T extends MediaItem> {
  readonly isOpen: Readable<boolean>;
  readonly isPresent: Readable<boolean>;
  readonly currentItem: Readable<T | undefined>;
  readonly settled: Occurrence<T>;
  readonly closed: Occurrence<T>;
  open(mediaSequence: MediaSequence<T>, item: T): boolean;
  prefetch(mediaSequence: MediaSequence<T>, item: T): void;
  cancelPrefetch(): void;
  close(): void;
  createView(): HTMLElement;
  dispose(): void;
}

export function createLightbox<T extends MediaItem>(dependencies: LightboxDependencies<T>): Lightbox<T> {
  const {
    scheduler, sizeObserver, viewport, remoteMedia, mediaResolver, lightboxKeyBindings, locateItem, createTopStartChild, listMoreMenuItems,
    actions: lightboxActions, preferences: lightboxPreferences, details: lightboxDetails, favorite: lightboxFavorite
  } = dependencies;
  const lightboxNavigation = new LightboxNavigation<T>({ settleDelay: SETTLE_DELAY }, scheduler);
  const lightboxRetentionList = new LightboxRetentionList<T>({ capacity: RETENTION_CAPACITY }, lightboxNavigation);
  const lightboxPrefetchList = new LightboxPrefetchList<T>({ capacity: PREFETCH_CAPACITY });
  const closeRequested = new Emitter<void>();
  const isMorphing = new Signal(false);
  const canShow = (item: T): boolean => hasMedia(item.media) && lightboxPreferences.mode.peek() !== "off";
  const stopCancellingPrefetchOnClose = lightboxNavigation.closed.on(() => lightboxPrefetchList.cancel());
  let viewCount = 0;
  return {
    isOpen: lightboxNavigation.isOpen,
    isPresent: computed(() => lightboxNavigation.isOpen.value || isMorphing.value),
    currentItem: lightboxNavigation.currentItem,
    settled: lightboxNavigation.settled,
    closed: lightboxNavigation.closed,
    open: (mediaSequence, item): boolean => {
      if (!canShow(item)) {
        return false;
      }
      lightboxNavigation.open(mediaSequence, item);
      return true;
    },
    prefetch: (mediaSequence, item): void => {
      if (canShow(item)) {
        lightboxPrefetchList.prefetch(mediaSequence, item);
      }
    },
    cancelPrefetch: (): void => lightboxPrefetchList.cancel(),
    close: (): void => {
      if (viewCount > 0) {
        closeRequested.emit();
      } else {
        lightboxNavigation.close();
      }
    },
    createView: (): HTMLElement => {
      viewCount += 1;
      onCleanup(() => {
        viewCount -= 1;
      });
      return composeLightboxDialog({
        scheduler, sizeObserver, viewport, remoteMedia, locateItem, closeRequested, lightboxActions, lightboxDetails, lightboxFavorite,
        lightboxPreferences, lightboxKeyBindings, mediaResolver, lightboxNavigation, createTopStartChild, listMoreMenuItems,
        retainedItems: lightboxRetentionList.items,
        prefetchedItems: lightboxPrefetchList.items,
        isMorphing
      });
    },
    dispose: (): void => {
      stopCancellingPrefetchOnClose();
      lightboxRetentionList.dispose();
      lightboxNavigation.dispose();
    }
  };
}
