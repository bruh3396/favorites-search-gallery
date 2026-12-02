import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { Child } from "@/core/ui/h/h";
import { Emitter } from "@/core/utils/reactive/emitter";
import { KeyBindings } from "@/core/ui/key_bindings/key_bindings";
import { LightboxActions } from "@/core/features/lightbox/lightbox_actions";
import { LightboxCommand } from "@/core/features/lightbox/commands/lightbox_command";
import { LightboxDetails } from "@/core/features/lightbox/details/lightbox_details";
import { LightboxFavorite } from "@/core/features/lightbox/favorite/lightbox_favorite";
import { LightboxMediaResolver } from "@/core/features/lightbox/media/lightbox_media_resolver";
import { LightboxNavigation } from "@/core/features/lightbox/navigation/lightbox_navigation";
import { LightboxPreferences } from "@/core/features/lightbox/lightbox_preferences";
import { LightboxRetentionList } from "@/core/features/lightbox/media/lightbox_retention_list";
import { MediaItem } from "@/core/domain/media/media_item";
import { MediaSequence } from "@/core/features/lightbox/navigation/media_sequence";
import { Occurrence } from "@/core/utils/reactive/occurrence";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { composeLightboxDialog } from "@/core/features/lightbox/lightbox_dialog_composer";
import { hasMedia } from "@/core/domain/media/media";
import { onCleanup } from "@/core/utils/reactive/scope";

const SETTLE_DELAY = 75;
const RETENTION_CAPACITY = 12;

export interface LightboxDependencies<T extends MediaItem> {
  scheduler: Pick<Scheduler, "schedule" | "requestFrame">;
  sizeObserver: SizeObserver;
  viewport: Pick<Viewport, "readDevicePixelRatio" | "readSize">;
  remoteMedia: Pick<RemoteMedia, "resolveMedia" | "resolvePreviewUrl" | "resolveOriginalUrl" | "decodeStill" | "loadOriginal">;
  actions: LightboxActions;
  preferences: LightboxPreferences;
  lightboxKeyBindings: Readable<KeyBindings<LightboxCommand>>;
  locateItem: (item: T) => Element | undefined;
  details?: LightboxDetails<T>;
  favorite?: LightboxFavorite<T>;
  createTopStartChild?: (currentItem: Readable<T | undefined>) => Child;
}

export interface Lightbox<T extends MediaItem> {
  readonly isOpen: Readable<boolean>;
  readonly isPresent: Readable<boolean>;
  readonly settled: Occurrence<T>;
  readonly closed: Occurrence<T>;
  readonly mediaCorrected: Occurrence<MediaItem>;
  open(mediaSequence: MediaSequence<T>, item: T): boolean;
  close(): void;
  createView(): HTMLElement;
  dispose(): void;
}

export function createLightbox<T extends MediaItem>(dependencies: LightboxDependencies<T>): Lightbox<T> {
  const {
    scheduler, sizeObserver, viewport, remoteMedia, lightboxKeyBindings, locateItem, createTopStartChild,
    actions: lightboxActions, preferences: lightboxPreferences, details: lightboxDetails, favorite: lightboxFavorite
  } = dependencies;
  const lightboxNavigation = new LightboxNavigation<T>({ settleDelay: SETTLE_DELAY }, scheduler);
  const lightboxRetentionList = new LightboxRetentionList<T>({ capacity: RETENTION_CAPACITY }, lightboxNavigation);
  const lightboxMediaResolver = new LightboxMediaResolver(media => remoteMedia.resolveMedia(media));
  const closeRequested = new Emitter<void>();
  const isMorphing = new Signal(false);
  let viewCount = 0;
  return {
    isOpen: lightboxNavigation.isOpen,
    isPresent: computed(() => lightboxNavigation.isOpen.value || isMorphing.value),
    settled: lightboxNavigation.settled,
    closed: lightboxNavigation.closed,
    mediaCorrected: lightboxMediaResolver.corrected,
    open: (mediaSequence, item): boolean => {
      if (!hasMedia(item.media) || lightboxPreferences.mode.peek() === "off") {
        return false;
      }
      lightboxNavigation.open(mediaSequence, item);
      return true;
    },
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
        lightboxPreferences, lightboxKeyBindings, lightboxMediaResolver, lightboxNavigation, createTopStartChild,
        retainedItems: lightboxRetentionList.items,
        isMorphing
      });
    },
    dispose: (): void => {
      lightboxRetentionList.dispose();
      lightboxNavigation.dispose();
    }
  };
}
