import { Readable, computed } from "@/core/utils/reactive/signal";
import { FloatingPill } from "@/core/ui/components/mobile/floating_pill/floating_pill";
import { h } from "@/core/ui/h/h";

export const StatusPillClass = {
  root: "fsg-StatusPill",
  text: "fsg-StatusPill-text"
} as const;

export interface StatusPillProps {
  text: Readable<string>;
}

export function StatusPill({ text }: StatusPillProps): HTMLElement {
  return (
    <div className={StatusPillClass.root} hidden={computed(() => text.value === "")}>
      <FloatingPill>
        <span className={StatusPillClass.text} role="status">{text}</span>
      </FloatingPill>
    </div>
  );
}
