import { Readable, computed } from "@/core/utils/reactive/signal";
import { Icon } from "@/core/ui/components/shared/icon/icon";
import { IconButton } from "@/core/ui/components/shared/icon_button/icon_button";
import { h } from "@/core/ui/h/h";

export const FloatingPillButtonClass = {
  root: "fsg-FloatingPillButton"
} as const;

export interface FloatingPillButtonProps {
  icon: Icon;
  label: string;
  highlighted: Readable<boolean>;
  onClick: () => void;
}

export function FloatingPillButton({ icon, label, highlighted, onClick }: FloatingPillButtonProps): HTMLElement {
  return (
    <div className={FloatingPillButtonClass.root} data-highlighted={computed(() => (highlighted.value ? "" : null))}>
      <IconButton icon={icon} label={label} onClick={onClick} />
    </div>
  );
}
