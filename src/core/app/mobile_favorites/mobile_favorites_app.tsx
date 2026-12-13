import { Child, h } from "@/core/ui/h/h";

export const MobileFavoritesAppClass = {
  root: "fsg-MobileFavoritesApp"
} as const;

export interface MobileFavoritesAppProps {
  children?: Child;
}

export function MobileFavoritesApp({ children }: MobileFavoritesAppProps): HTMLElement {
  return <div className={MobileFavoritesAppClass.root}>{children}</div>;
}
