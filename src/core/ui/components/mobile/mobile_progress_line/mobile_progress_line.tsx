import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { Progress } from "@/core/ui/components/shared/progress/progress";
import { h } from "@/core/ui/h/h";

export const MobileProgressLineClass = {
  root: "fsg-MobileProgressLine",
  bar: "fsg-MobileProgressLine-bar"
} as const;

export interface MobileProgressLineProps {
  label: string;
  progress: Readable<Progress>;
}

export function MobileProgressLine({ label, progress }: MobileProgressLineProps): HTMLElement {
  const fraction = computed(() => (typeof progress.value === "number" ? Math.min(1, Math.max(0, progress.value)) : null));
  const root = (
    <div
      className={MobileProgressLineClass.root}
      role="progressbar"
      aria-label={label}
      aria-valuenow={computed(() => (fraction.value === null ? null : String(Math.round(fraction.value * 100))))}
      hidden={computed(() => progress.value === "idle")}
    >
      <div className={MobileProgressLineClass.bar} />
    </div>
  );

  effect(() => root.style.setProperty("--fsg-MobileProgressLine-fraction", String(fraction.value ?? 0)));
  return root;
}
