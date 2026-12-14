import { Child, h } from "@/core/ui/h/h";
import { CircleButton } from "@/core/ui/components/mobile/circle_button/circle_button";
import { FloatingPill } from "@/core/ui/components/mobile/floating_pill/floating_pill";

export const MobileFavoritesScreenClass = {
  root: "fsg-MobileFavoritesScreen",
  panels: "fsg-MobileFavoritesScreen-panels",
  progress: "fsg-MobileFavoritesScreen-progress",
  top: "fsg-MobileFavoritesScreen-top",
  topEnd: "fsg-MobileFavoritesScreen-topEnd",
  status: "fsg-MobileFavoritesScreen-status"
} as const;

export interface MobileFavoritesScreenProps {
  searchPanels: Node;
  progressChild: Child;
  topEndChild: Child;
  statusChild: Child;
  bottomChild: Child;
  openDrawer: () => void;
}

export function MobileFavoritesScreen({
  searchPanels, progressChild, topEndChild, statusChild, bottomChild, openDrawer
}: MobileFavoritesScreenProps): HTMLElement {
  return (
    <div className={MobileFavoritesScreenClass.root}>
      <div className={MobileFavoritesScreenClass.panels}>{searchPanels}</div>
      <div className={MobileFavoritesScreenClass.progress}>{progressChild}</div>
      <div className={MobileFavoritesScreenClass.top}>
        <FloatingPill>
          <CircleButton icon="menu" label="Menu" look="plain" onClick={openDrawer} />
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
