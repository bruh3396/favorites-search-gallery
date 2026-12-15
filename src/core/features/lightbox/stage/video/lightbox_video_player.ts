import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { LightboxMediaCache } from "@/core/features/lightbox/stage/lightbox_media_cache";
import { MediaItem } from "@/core/domain/media/media_item";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { VideoPool } from "@/core/features/lightbox/stage/video/video_pool";
import { currentDocument } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";
import { putCurrentFirst } from "@/core/features/lightbox/stage/media_item_utilities";

export interface LightboxVideoPlayerConfiguration {
  readonly capacity: number;
}

export interface LightboxVideoPlayerDependencies {
  remoteMedia: Pick<RemoteMedia, "resolveOriginalUrl">;
  mediaResolver: Pick<MediaResolver, "readResolved">;
  currentItem: Readable<MediaItem | undefined>;
  pinnedItems: Readable<readonly MediaItem[]>;
  volume: StoredValue<number>;
  muted: StoredValue<boolean>;
}

export class LightboxVideoPlayer {
  public readonly video: Readable<HTMLVideoElement | undefined>;
  private readonly muted: StoredValue<boolean>;

  constructor(configuration: LightboxVideoPlayerConfiguration, dependencies: LightboxVideoPlayerDependencies) {
    const { remoteMedia, mediaResolver, currentItem, pinnedItems, volume, muted } = dependencies;
    const ownerDocument = currentDocument();

    this.muted = muted;
    const videoPool = new VideoPool({ capacity: configuration.capacity }, () => this.createVideo(ownerDocument, volume));
    const lightboxMediaCache = new LightboxMediaCache<HTMLVideoElement>({ kind: "video", capacity: configuration.capacity }, {
      load: async(media, signal): Promise<HTMLVideoElement> => {
        const url = await remoteMedia.resolveOriginalUrl(media);

        signal.throwIfAborted();
        return videoPool.acquire(url);
      },
      release: (video): void => videoPool.release(video)
    });

    this.video = computed(() => lightboxMediaCache.loaded.value.get(currentItem.value?.id ?? ""));
    let shownVideo: HTMLVideoElement | undefined;

    effect(() => lightboxMediaCache.pin(putCurrentFirst(mediaResolver.readResolved(pinnedItems.value), currentItem.value)));
    effect(() => {
      const video = this.video.value;

      if (video === shownVideo) {
        return;
      }
      shownVideo?.pause();
      shownVideo = video;

      if (video !== undefined) {
        playVideo(video);
      }
    });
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

function playVideo(video: HTMLVideoElement): void {
  video.play().catch((error: unknown) => {
    if (!(error instanceof DOMException && error.name === "AbortError")) {
      console.error(error);
    }
  });
}
