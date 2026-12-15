import { MediaItem } from "@/core/domain/media/media_item";

export interface LightboxNeighbors<T extends MediaItem> {
  readonly previous?: T;
  readonly next?: T;
}
