import { Child, h } from "@/core/ui/h/h";
import { CircleButton } from "@/core/ui/components/mobile/circle_button/circle_button";
import { FloatingPill } from "@/core/ui/components/mobile/floating_pill/floating_pill";

export const MobileFavoritesScreenClass = {
  root: "fsg-MobileFavoritesScreen",
  panels: "fsg-MobileFavoritesScreen-panels",
  scrubber: "fsg-MobileFavoritesScreen-scrubber",
  progress: "fsg-MobileFavoritesScreen-progress",
  top: "fsg-MobileFavoritesScreen-top",
  topStart: "fsg-MobileFavoritesScreen-topStart",
  topEnd: "fsg-MobileFavoritesScreen-topEnd",
  status: "fsg-MobileFavoritesScreen-status"
} as const;

export interface MobileFavoritesScreenProps {
  searchPanels: Node;
  scrubberChild: Child;
  progressChild: Child;
  topEndChild: Child;
  statusChild: Child;
  bottomChild: Child;
  openDrawer: () => void;
  openSettings: () => void;
}

export function MobileFavoritesScreen({
  searchPanels, scrubberChild, progressChild, topEndChild, statusChild, bottomChild, openDrawer, openSettings
}: MobileFavoritesScreenProps): HTMLElement {
  return (
    <div className={MobileFavoritesScreenClass.root}>
      <div className={MobileFavoritesScreenClass.panels}>{searchPanels}</div>
      <div className={MobileFavoritesScreenClass.scrubber}>{scrubberChild}</div>
      <div className={MobileFavoritesScreenClass.progress}>{progressChild}</div>
      <div className={MobileFavoritesScreenClass.top}>
        <div className={MobileFavoritesScreenClass.topStart}>
          <FloatingPill>
            <CircleButton icon="menu" label="Menu" look="plain" onClick={openDrawer} />
          </FloatingPill>
          <FloatingPill>
            <CircleButton icon="settings" label="Settings" look="plain" onClick={openSettings} />
          </FloatingPill>
        </div>
        <div className={MobileFavoritesScreenClass.topEnd}>
          {topEndChild}
          <div className={MobileFavoritesScreenClass.status}>{statusChild}</div>
        </div>
      </div>
      {bottomChild}
    </div>
  );
}
