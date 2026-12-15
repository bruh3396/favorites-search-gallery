import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { FloatingPill } from "@/core/ui/components/mobile/floating_pill/floating_pill";
import { MediaItem } from "@/core/domain/media/media_item";
import { MediaSequence } from "@/core/features/lightbox/navigation/media_sequence";
import { MediaSequencePosition } from "@/core/features/lightbox/navigation/media_sequence_position";
import { h } from "@/core/ui/h/h";

export const MobileLightboxPositionClass = {
  root: "fsg-MobileLightboxPosition",
  index: "fsg-MobileLightboxPosition-index",
  total: "fsg-MobileLightboxPosition-total"
} as const;

export interface MobileLightboxPositionProps<T extends MediaItem> {
  position: Readable<MediaSequencePosition | undefined>;
  mediaSequence: Readable<MediaSequence<T> | undefined>;
}

export function MobileLightboxPosition<T extends MediaItem>({ position, mediaSequence }: MobileLightboxPositionProps<T>): HTMLElement {
  const index: HTMLElement = (
    <b className={MobileLightboxPositionClass.index}>{computed(() => (position.value === undefined ? "" : (position.value.index + 1).toLocaleString()))}</b>
  );
  const total: HTMLElement = (
    <span className={MobileLightboxPositionClass.total}>
      {computed(() => (position.value?.total === undefined ? "" : `/ ${position.value.total.toLocaleString()}`))}
    </span>
  );
  const root: HTMLElement = (
    <span className={MobileLightboxPositionClass.root} hidden={computed(() => position.value === undefined)}>{index}{total}</span>
  );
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
  return <FloatingPill>{root}</FloatingPill>;
}
