import { Child, h } from "@/core/ui/h/h";

export const SplitViewPaneClass = {
  root: "fsg-SplitViewPane"
} as const;

export interface SplitViewPaneProps {
  label: string;
  headerChild: Child;
  onFocus: () => void;
  children: Child;
}

export function SplitViewPane({ label, headerChild, onFocus, children }: SplitViewPaneProps): HTMLElement {
  return (
    <section className={SplitViewPaneClass.root} aria-label={label} onPointerdown={onFocus} onFocusin={onFocus}>
      {headerChild}
      {children}
    </section>
  );
}
