import { Readable, Signal } from "@/core/utils/reactive/signal";
import { LightboxMediaElement } from "@/core/features/lightbox/media/lightbox_media_element";
import { LightboxNavigation } from "@/core/features/lightbox/navigation/lightbox_navigation";
import { MediaItem } from "@/core/domain/media/media_item";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { Viewport } from "@/core/boundary/ports/viewport/viewport";
import { morphLightboxMedia } from "@/core/features/lightbox/close_morph/lightbox_media_morpher";

export interface LightboxCloserConfiguration {
  readonly locateFrameLimit: number;
}

export const DEFAULT_LIGHTBOX_CLOSER_CONFIGURATION: LightboxCloserConfiguration = { locateFrameLimit: 12 };

export interface LightboxCloserDependencies<T extends MediaItem> {
  scheduler: Pick<Scheduler, "requestFrame">;
  viewport: Pick<Viewport, "readDevicePixelRatio">;
  lightboxNavigation: Pick<LightboxNavigation<T>, "currentItem" | "close">;
  shownMedia: Readable<LightboxMediaElement | undefined>;
  canMorph: Readable<boolean>;
  morphDuration: Readable<number>;
  locateItem: (item: T) => Element | undefined;
  isMorphing: Pick<Signal<boolean>, "value">;
}

export class LightboxCloser<T extends MediaItem> {
  private morphCount: number;

  constructor(private readonly configuration: LightboxCloserConfiguration, private readonly dependencies: LightboxCloserDependencies<T>) {
    this.morphCount = 0;
  }

  public close(): void {
    const { scheduler, viewport, lightboxNavigation, shownMedia, canMorph, morphDuration, locateItem, isMorphing } = this.dependencies;
    const item = lightboxNavigation.currentItem.peek();
    const source = shownMedia.peek();

    if (item === undefined || source === undefined || !canMorph.peek()) {
      lightboxNavigation.close();
      return;
    }

    this.morphCount += 1;
    isMorphing.value = true;
    void morphLightboxMedia(
      source,
      { duration: morphDuration.peek(), pixelRatio: viewport.readDevicePixelRatio(), locateFrameLimit: this.configuration.locateFrameLimit, scheduler },
      { close: () => lightboxNavigation.close(), locate: () => locateItem(item) }
    ).then(() => {
      this.morphCount -= 1;
      isMorphing.value = this.morphCount > 0;
    });
  }
}
