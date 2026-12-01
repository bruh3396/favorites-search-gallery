import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export const LightboxImageClass = {
  root: "fsg-LightboxImage"
} as const;

export interface LightboxImageProps {
  element: Readable<HTMLCanvasElement | HTMLImageElement | undefined>;
}

export function LightboxImage(props: LightboxImageProps): HTMLElement {
  const root = (
    <div className={LightboxImageClass.root} hidden={computed(() => props.element.value === undefined)} />
  ) as HTMLElement;

  effect(() => {
    const element = props.element.value;

    if (element instanceof HTMLImageElement) {
      element.draggable = false;
    }
    root.replaceChildren(...(element === undefined ? [] : [element]));
  });
  return root;
}
