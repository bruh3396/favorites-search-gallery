import { CircleButton } from "@/core/ui/components/mobile/circle_button/circle_button";
import { FloatingPill } from "@/core/ui/components/mobile/floating_pill/floating_pill";
import { h } from "@/core/ui/h/h";

export interface BackButtonProps {
  close: () => void;
}

export function BackButton({ close }: BackButtonProps): HTMLElement {
  return (
    <FloatingPill>
      <CircleButton icon="chevronLeft" label="Back" look="plain" onClick={close} />
    </FloatingPill>
  );
}
