import { Readable, computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export const MobileChipClass = {
  root: "fsg-MobileChip"
} as const;

export interface MobileChipProps {
  label: string;
  pressed: Readable<boolean>;
  onClick: () => void;
}

export function MobileChip({ label, pressed, onClick }: MobileChipProps): HTMLElement {
  return (
    <button type="button" className={MobileChipClass.root} aria-pressed={computed(() => String(pressed.value))} onClick={onClick}>
      {label}
    </button>
  );
}
