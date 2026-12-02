import { Child, h } from "@/core/ui/h/h";

export const FloatingPillClass = {
  root: "fsg-FloatingPill"
} as const;

export interface FloatingPillProps {
  children?: Child;
}

export function FloatingPill({ children }: FloatingPillProps): HTMLElement {
  return <div className={FloatingPillClass.root}>{children}</div>;
}
