import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export const LightboxVideoClass = {
  root: "fsg-LightboxVideo"
} as const;

export interface LightboxVideoProps {
  element: Readable<HTMLVideoElement | undefined>;
  onClick?: () => void;
  onFocusIn?: () => void;
}

export function LightboxVideo(props: LightboxVideoProps): HTMLElement {
  const { onClick, onFocusIn } = props;
  const root = (
    <div
      className={LightboxVideoClass.root}
      hidden={computed(() => props.element.value === undefined)}
      onClick={onClick === undefined ? undefined : (event: MouseEvent): void => handleClick(event, onClick)}
      onFocusin={onFocusIn}
    />
  ) as HTMLElement;

  effect(() => root.replaceChildren(...(props.element.value === undefined ? [] : [props.element.value])));
  return root;
}

function handleClick(event: MouseEvent, onClick: () => void): void {
  if (event.ctrlKey || event.metaKey) {
    return;
  }
  event.preventDefault();
  onClick();
}
