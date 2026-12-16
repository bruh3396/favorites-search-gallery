import { DEFAULT_LIGHTBOX_STAGE_CONFIGURATION, LightboxStage, LightboxStageConfiguration, LightboxStageDependencies, createLightboxStage } from "@/core/features/lightbox/stage/lightbox_stage";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { LightboxNavigation } from "@/core/features/lightbox/navigation/lightbox_navigation";
import { LightboxNeighbors } from "@/core/features/lightbox/navigation/lightbox_neighbors";
import { LightboxPreferences } from "@/core/features/lightbox/lightbox_preferences";
import { LightboxPrefetchList } from "@/core/features/lightbox/preloading/lightbox_prefetch_list";
import { LightboxRetentionList } from "@/core/features/lightbox/preloading/lightbox_retention_list";
import { MediaItem } from "@/core/domain/media/media_item";
import { MediaSequence } from "@/core/features/lightbox/navigation/media_sequence";
import { MediaSequencePosition } from "@/core/features/lightbox/navigation/media_sequence_position";
import { Occurrence } from "@/core/utils/reactive/occurrence";
import { Size } from "@/core/utils/geometry/size";
import { hasMedia } from "@/core/domain/media/media";

const SETTLE_DELAY = 75;
const PREFETCH_CAPACITY = 3;

export interface LightboxConfiguration {
  readonly retentionCapacity: number;
  readonly stageConfiguration: LightboxStageConfiguration;
}

export const DEFAULT_LIGHTBOX_CONFIGURATION: LightboxConfiguration = {
  retentionCapacity: 12,
  stageConfiguration: DEFAULT_LIGHTBOX_STAGE_CONFIGURATION
};

export interface LightboxDependencies<T extends MediaItem> {
  scheduler: LightboxStageDependencies<T>["scheduler"];
  viewport: LightboxStageDependencies<T>["viewport"];
  remoteMedia: LightboxStageDependencies<T>["remoteMedia"];
  mediaResolver: LightboxStageDependencies<T>["mediaResolver"];
  preferences: LightboxPreferences;
}

export interface Lightbox<T extends MediaItem> {
  readonly isOpen: Readable<boolean>;
  readonly isPresent: Readable<boolean>;
  readonly currentItem: Readable<T | undefined>;
  readonly sequence: Readable<MediaSequence<T> | undefined>;
  readonly position: Readable<MediaSequencePosition | undefined>;
  readonly neighbors: Readable<LightboxNeighbors<T>>;
  readonly settled: Occurrence<T>;
  readonly closed: Occurrence<T>;
  readonly isMorphing: Signal<boolean>;
  open(mediaSequence: MediaSequence<T>, item: T): boolean;
  prefetch(mediaSequence: MediaSequence<T>, item: T): void;
  cancelPrefetch(): void;
  goToNext(): Promise<void>;
  goToPrevious(): Promise<void>;
  close(): void;
  closeNow(): void;
  handleClose(close: () => void): () => void;
  createStage(frameSize: Readable<Size>): LightboxStage;
  dispose(): void;
}

export function createLightbox<T extends MediaItem>(configuration: LightboxConfiguration, dependencies: LightboxDependencies<T>): Lightbox<T> {
  const { scheduler, viewport, remoteMedia, mediaResolver, preferences: lightboxPreferences } = dependencies;
  const lightboxNavigation = new LightboxNavigation<T>({ settleDelay: SETTLE_DELAY }, scheduler);
  const lightboxRetentionList = new LightboxRetentionList<T>({ capacity: configuration.retentionCapacity }, lightboxNavigation);
  const lightboxPrefetchList = new LightboxPrefetchList<T>({ capacity: PREFETCH_CAPACITY });
  const isMorphing = new Signal(false);
  const canShow = (item: T): boolean => hasMedia(item.media) && lightboxPreferences.mode.peek() !== "off";
  const stopCancellingPrefetchOnClose = lightboxNavigation.closed.on(() => lightboxPrefetchList.cancel());
  const isPresent = computed(() => lightboxNavigation.isOpen.value || isMorphing.value);
  let registeredClose: (() => void) | undefined;
  return {
    isOpen: lightboxNavigation.isOpen,
    isPresent,
    currentItem: lightboxNavigation.currentItem,
    sequence: lightboxNavigation.sequence,
    position: lightboxNavigation.position,
    neighbors: lightboxNavigation.neighbors,
    settled: lightboxNavigation.settled,
    closed: lightboxNavigation.closed,
    isMorphing,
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
    goToNext: (): Promise<void> => lightboxNavigation.goToNext(),
    goToPrevious: (): Promise<void> => lightboxNavigation.goToPrevious(),
    close: (): void => {
      if (registeredClose === undefined) {
        lightboxNavigation.close();
      } else {
        registeredClose();
      }
    },
    closeNow: (): void => lightboxNavigation.close(),
    handleClose: (close): (() => void) => {
      registeredClose = close;
      return (): void => {
        if (registeredClose === close) {
          registeredClose = undefined;
        }
      };
    },
    createStage: (frameSize): LightboxStage => createLightboxStage<T>(configuration.stageConfiguration, {
      scheduler, viewport, remoteMedia, mediaResolver, lightboxNavigation, lightboxPreferences, isPresent, frameSize,
      retainedItems: lightboxRetentionList.items,
      prefetchedItems: lightboxPrefetchList.items
    }),
    dispose: (): void => {
      stopCancellingPrefetchOnClose();
      lightboxRetentionList.dispose();
      lightboxNavigation.dispose();
    }
  };
}
