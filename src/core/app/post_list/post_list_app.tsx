import { Readable, computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export const PostListAppClass = {
  grid: "fsg-PostListApp-grid"
} as const;

export interface PostListAppProps {
  feedStart: HTMLElement;
  grid: HTMLElement;
  feedEnd: HTMLElement;
  lightboxView: HTMLElement;
  overlay: HTMLElement;
  waiting: Readable<boolean>;
}

export function PostListApp({ feedStart, grid, feedEnd, lightboxView, overlay, waiting }: PostListAppProps): HTMLElement[] {
  return [
    feedStart,
    <div className={PostListAppClass.grid} data-waiting={computed(() => (waiting.value ? "" : null))}>{grid}</div>,
    feedEnd,
    overlay,
    lightboxView
  ];
}
