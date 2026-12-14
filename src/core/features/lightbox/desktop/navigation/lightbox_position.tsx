import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { MediaItem } from "@/core/domain/media/media_item";
import { MediaSequence } from "@/core/features/lightbox/navigation/media_sequence";
import { MediaSequencePosition } from "@/core/features/lightbox/navigation/media_sequence_position";
import { h } from "@/core/ui/h/h";

export const LightboxPositionClass = {
  root: "fsg-LightboxPosition",
  index: "fsg-LightboxPosition-index",
  total: "fsg-LightboxPosition-total"
} as const;

export interface LightboxPositionProps<T extends MediaItem> {
  position: Readable<MediaSequencePosition | undefined>;
  mediaSequence: Readable<MediaSequence<T> | undefined>;
}

export function LightboxPosition<T extends MediaItem>({ position, mediaSequence }: LightboxPositionProps<T>): HTMLElement {
  const index: HTMLElement = (
    <span className={LightboxPositionClass.index}>
      {computed(() => (position.value === undefined ? "" : (position.value.index + 1).toLocaleString()))}
    </span>
  );
  const total: HTMLElement = (
    <span className={LightboxPositionClass.total}>
      {computed(() => (position.value?.total === undefined ? "" : ` / ${position.value.total.toLocaleString()}`))}
    </span>
  );
  const root: HTMLElement = <span className={LightboxPositionClass.root}>{index}{total}</span>;
  let shownMediaSequence: MediaSequence<T> | undefined;

  effect(() => {
    const currentMediaSequence = mediaSequence.value;

    if (currentMediaSequence === undefined) {
      delete root.dataset.searchChanged;
    } else if (shownMediaSequence !== undefined && currentMediaSequence !== shownMediaSequence) {
      root.dataset.searchChanged = "true";
      [root, index, total].flatMap(element => element.getAnimations()).forEach(animation => {
        animation.cancel();
        animation.play();
      });
    }
    shownMediaSequence = currentMediaSequence;
  });
  return root;
}
