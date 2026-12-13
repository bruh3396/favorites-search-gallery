import { Child, h } from "@/core/ui/h/h";
import { FloatingPill } from "@/core/ui/components/floating_pill/floating_pill";
import { IconButton } from "@/core/ui/components/icon_button/icon_button";

export const MobileFavoritesScreenClass = {
  root: "fsg-MobileFavoritesScreen",
  panels: "fsg-MobileFavoritesScreen-panels",
  progress: "fsg-MobileFavoritesScreen-progress",
  top: "fsg-MobileFavoritesScreen-top",
  menuButton: "fsg-MobileFavoritesScreen-menuButton",
  topEnd: "fsg-MobileFavoritesScreen-topEnd",
  status: "fsg-MobileFavoritesScreen-status"
} as const;

export interface MobileFavoritesScreenProps {
  searchPanels: Node;
  progressChild: Child;
  topEndChild: Child;
  statusChild: Child;
  bottomChild: Child;
  openMenu: () => void;
}

export function MobileFavoritesScreen({
  searchPanels, progressChild, topEndChild, statusChild, bottomChild, openMenu
}: MobileFavoritesScreenProps): HTMLElement {
  return (
    <div className={MobileFavoritesScreenClass.root}>
      <div className={MobileFavoritesScreenClass.panels}>{searchPanels}</div>
      <div className={MobileFavoritesScreenClass.progress}>{progressChild}</div>
      <div className={MobileFavoritesScreenClass.top}>
        <FloatingPill>
          <IconButton className={MobileFavoritesScreenClass.menuButton} icon="menu" label="Menu" onClick={openMenu} />
        </FloatingPill>
        <div className={MobileFavoritesScreenClass.topEnd}>
          {topEndChild}
          <div className={MobileFavoritesScreenClass.status}>{statusChild}</div>
        </div>
      </div>
      {bottomChild}
    </div>
  );
}
