import { Readable, computed } from "@/core/utils/reactive/signal";
import { IconButton } from "@/core/ui/components/icon_button/icon_button";
import { h } from "@/core/ui/h/h";

export const SidePaneHeaderClass = {
  root: "fsg-SidePaneHeader",
  title: "fsg-SidePaneHeader-title"
} as const;

export interface SidePaneHeaderProps {
  title: Readable<string>;
  active: Readable<boolean>;
  closeLabel: string;
  onClose: () => void;
}

export function SidePaneHeader({ title, active, closeLabel, onClose }: SidePaneHeaderProps): HTMLElement {
  return (
    <header className={SidePaneHeaderClass.root} data-active={computed(() => (active.value ? "" : null))}>
      <span className={SidePaneHeaderClass.title}>{title}</span>
      <IconButton icon="close" label={closeLabel} size="small" onClick={onClose} />
    </header>
  );
}
