import { Readable, computed } from "@/core/utils/reactive/signal";
import { IconButton } from "@/core/ui/components/shared/icon_button/icon_button";
import { h } from "@/core/ui/h/h";

export const SplitViewPaneHeaderClass = {
  root: "fsg-SplitViewPaneHeader",
  title: "fsg-SplitViewPaneHeader-title"
} as const;

export interface SplitViewPaneHeaderProps {
  title: Readable<string>;
  active: Readable<boolean>;
  closeLabel: string;
  onClose: () => void;
}

export function SplitViewPaneHeader({ title, active, closeLabel, onClose }: SplitViewPaneHeaderProps): HTMLElement {
  return (
    <header className={SplitViewPaneHeaderClass.root} data-active={computed(() => (active.value ? "" : null))}>
      <span className={SplitViewPaneHeaderClass.title}>{title}</span>
      <IconButton icon="close" label={closeLabel} size="small" onClick={onClose} />
    </header>
  );
}
