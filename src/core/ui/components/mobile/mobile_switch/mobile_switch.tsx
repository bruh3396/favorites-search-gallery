import { Readable, computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export const MobileSwitchClass = {
  root: "fsg-MobileSwitch",
  thumb: "fsg-MobileSwitch-thumb"
} as const;

export interface MobileSwitchProps {
  label: string;
  value: Readable<boolean>;
  onValueChange: (value: boolean) => void;
}

export function MobileSwitch({ label, value, onValueChange }: MobileSwitchProps): HTMLElement {
  return (
    <button
      type="button"
      className={MobileSwitchClass.root}
      role="switch"
      aria-label={label}
      aria-checked={computed(() => String(value.value))}
      onClick={() => onValueChange(!value.peek())}
    >
      <span className={MobileSwitchClass.thumb} />
    </button>
  );
}
