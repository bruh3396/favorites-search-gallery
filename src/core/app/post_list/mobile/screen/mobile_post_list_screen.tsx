import { Child, h } from "@/core/ui/h/h";
import { CircleButton } from "@/core/ui/components/mobile/circle_button/circle_button";
import { FloatingPill } from "@/core/ui/components/mobile/floating_pill/floating_pill";

export const MobilePostListScreenClass = {
  root: "fsg-MobilePostListScreen",
  top: "fsg-MobilePostListScreen-top",
  topStart: "fsg-MobilePostListScreen-topStart"
} as const;

export interface MobilePostListScreenProps {
  results: Node;
  topEndChild: Child;
  bottomChild: Child;
  openDrawer: () => void;
  openSettings: () => void;
}

export function MobilePostListScreen({ results, topEndChild, bottomChild, openDrawer, openSettings }: MobilePostListScreenProps): HTMLElement {
  return (
    <div className={MobilePostListScreenClass.root}>
      {results}
      <div className={MobilePostListScreenClass.top}>
        <div className={MobilePostListScreenClass.topStart}>
          <FloatingPill>
            <CircleButton icon="menu" label="Menu" look="plain" onClick={openDrawer} />
          </FloatingPill>
          <FloatingPill>
            <CircleButton icon="settings" label="Settings" look="plain" onClick={openSettings} />
          </FloatingPill>
        </div>
        {topEndChild}
      </div>
      {bottomChild}
    </div>
  );
}
