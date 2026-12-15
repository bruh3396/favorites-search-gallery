import { Child, Reactive, h } from "@/core/ui/h/h";
import { Icon } from "@/core/ui/components/shared/icon/icon";
import { IconButton } from "@/core/ui/components/shared/icon_button/icon_button";
import { Readable } from "@/core/utils/reactive/signal";

export const SidePanelClass = {
  root: "fsg-SidePanel",
  header: "fsg-SidePanel-header",
  title: "fsg-SidePanel-title",
  toolbar: "fsg-SidePanel-toolbar",
  search: "fsg-SidePanel-search",
  content: "fsg-SidePanel-content"
} as const;

interface SidePanelAction {
  readonly label: Reactive<string>;
  readonly icon: Reactive<Icon>;
  readonly disabled?: Readable<boolean>;
  onClick: () => void;
}

export interface SidePanelProps {
  title: string;
  actions?: readonly SidePanelAction[];
  searchChild?: Child;
  children?: Child;
}

export function SidePanel({ title, actions: sidePanelActions = [], searchChild, children }: SidePanelProps): HTMLElement {
  return (
    <section className={SidePanelClass.root}>
      <header className={SidePanelClass.header}>
        <h2 className={SidePanelClass.title}>{title}</h2>
        <div className={SidePanelClass.toolbar} role="toolbar" aria-label={title}>
          {sidePanelActions.map(sidePanelAction => (
            <IconButton
              icon={sidePanelAction.icon}
              label={sidePanelAction.label}
              size="small"
              disabled={sidePanelAction.disabled}
              onClick={sidePanelAction.onClick}
            />
          ))}
        </div>
      </header>
      {searchChild !== undefined && <div className={SidePanelClass.search}>{searchChild}</div>}
      <div className={SidePanelClass.content}>{children}</div>
    </section>
  );
}
