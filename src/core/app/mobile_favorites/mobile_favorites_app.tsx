import { Child, h } from "@/core/ui/h/h";

export const MobileFavoritesAppClass = {
  root: "fsg-MobileFavoritesApp",
  panels: "fsg-MobileFavoritesApp-panels",
  top: "fsg-MobileFavoritesApp-top"
} as const;

export interface MobileFavoritesAppProps {
  searchPanels: Node;
  topEndChild: Child;
  bottomChild: Child;
}

export function MobileFavoritesApp({ searchPanels, topEndChild, bottomChild }: MobileFavoritesAppProps): HTMLElement {
  return (
    <div className={MobileFavoritesAppClass.root}>
      <div className={MobileFavoritesAppClass.panels}>{searchPanels}</div>
      <div className={MobileFavoritesAppClass.top}>{topEndChild}</div>
      {bottomChild}
    </div>
  );
}
