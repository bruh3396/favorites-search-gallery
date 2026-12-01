import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { LightboxMediaCache } from "@/core/features/lightbox/media/lightbox_media_cache";
import { LightboxMediaResolver } from "@/core/features/lightbox/media/lightbox_media_resolver";
import { LightboxVideoPool } from "@/core/features/lightbox/media/lightbox_video_pool";
import { MediaItem } from "@/core/domain/media/media_item";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { currentDocument } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";
import { playVideo } from "@/core/features/lightbox/media/video_utilities";
import { putCurrentFirst } from "@/core/features/lightbox/media/media_item_utilities";

export interface LightboxVideoPlayerConfiguration {
  readonly capacity: number;
}

export interface LightboxVideoPlayerDependencies {
  remoteMedia: Pick<RemoteMedia, "resolveOriginalUrl">;
  lightboxMediaResolver: Pick<LightboxMediaResolver, "readResolved">;
  currentItem: Readable<MediaItem | undefined>;
  retainedItems: Readable<readonly MediaItem[]>;
  volume: StoredValue<number>;
  muted: StoredValue<boolean>;
}

export class LightboxVideoPlayer {
  public readonly video: Readable<HTMLVideoElement | undefined>;
  private readonly muted: StoredValue<boolean>;

  constructor(configuration: LightboxVideoPlayerConfiguration, dependencies: LightboxVideoPlayerDependencies) {
    const { remoteMedia, lightboxMediaResolver, currentItem, retainedItems, volume, muted } = dependencies;
    const ownerDocument = currentDocument();

    this.muted = muted;
    const lightboxVideoPool = new LightboxVideoPool({ capacity: configuration.capacity }, () => this.createVideo(ownerDocument, volume));
    const lightboxMediaCache = new LightboxMediaCache<HTMLVideoElement>({ kind: "video", capacity: configuration.capacity }, {
      load: async(media, signal): Promise<HTMLVideoElement> => {
        const url = await remoteMedia.resolveOriginalUrl(media);

        signal.throwIfAborted();
        return lightboxVideoPool.acquire(url);
      },
      release: (video): void => lightboxVideoPool.release(video)
    });

    this.video = computed(() => lightboxMediaCache.loaded.value.get(currentItem.value?.id ?? ""));
    effect(() => lightboxMediaCache.pin(putCurrentFirst(lightboxMediaResolver.readResolved(retainedItems.value), currentItem.value)));
    effect(() => {
      const video = this.video.value;

      if (video !== undefined) {
        video.volume = volume.value;
        video.muted = muted.value;
      }
    });
    onCleanup(() => lightboxMediaCache.dispose());
  }

  public toggleMute(): void {
    if (this.video.peek() !== undefined) {
      this.muted.set(!this.muted.peek());
    }
  }

  public togglePause(): void {
    const video = this.video.peek();

    if (video === undefined) {
      return;
    }

    if (video.paused) {
      playVideo(video);
    } else {
      video.pause();
    }
  }

  private createVideo(ownerDocument: Document, volume: StoredValue<number>): HTMLVideoElement {
    const video = ownerDocument.createElement("video");

    video.controls = true;
    video.loop = true;
    video.preload = "auto";
    video.setAttribute("controlsList", "nofullscreen");
    video.addEventListener("volumechange", () => {
      if (video === this.video.peek()) {
        const { volume: currentVolume, muted: isMuted } = video;

        volume.set(currentVolume);
        this.muted.set(isMuted);
      }
    });
    return video;
  }
}
