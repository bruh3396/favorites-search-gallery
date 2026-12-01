import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { MediaSequencePosition } from "@/core/features/lightbox/navigation/media_sequence_position";
import { h } from "@/core/ui/h/h";

export const LightboxPositionClass = {
  root: "fsg-LightboxPosition",
  index: "fsg-LightboxPosition-index",
  total: "fsg-LightboxPosition-total"
} as const;

export interface LightboxPositionProps {
  position: Readable<MediaSequencePosition | undefined>;
}

export function LightboxPosition({ position }: LightboxPositionProps): HTMLElement {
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
  let shownTotal: number | undefined;

  effect(() => {
    const currentTotal = position.value?.total;

    if (currentTotal === undefined) {
      delete root.dataset.searchChanged;
    } else if (shownTotal !== undefined && currentTotal !== shownTotal) {
      root.dataset.searchChanged = "true";
      [root, index, total].flatMap(element => element.getAnimations()).forEach(animation => {
        animation.cancel();
        animation.play();
      });
    }
    shownTotal = currentTotal;
  });
  return root;
}
