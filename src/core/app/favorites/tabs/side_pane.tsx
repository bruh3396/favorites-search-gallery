import { Child, h } from "@/core/ui/h/h";

export const SidePaneClass = {
  root: "fsg-SidePane"
} as const;

export interface SidePaneProps {
  label: string;
  headerChild: Child;
  onFocus: () => void;
  children: Child;
}

export function SidePane({ label, headerChild, onFocus, children }: SidePaneProps): HTMLElement {
  return (
    <section className={SidePaneClass.root} aria-label={label} onPointerdown={onFocus} onFocusin={onFocus}>
      {headerChild}
      {children}
    </section>
  );
}
