import { Child, Reactive, h } from "@/core/ui/h/h";
import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { Icon } from "@/core/ui/components/shared/icon/icon";
import { IconButton } from "@/core/ui/components/shared/icon_button/icon_button";
import { SwitchedView } from "@/core/ui/components/shared/switched_view/switched_view";

export const ActivityBarClass = {
  root: "fsg-ActivityBar",
  rail: "fsg-ActivityBar-rail",
  item: "fsg-ActivityBar-item",
  footer: "fsg-ActivityBar-footer",
  view: "fsg-ActivityBar-view"
} as const;

const PROGRESS_PROPERTY = "--fsg-ActivityBar-item-progress";

export interface ActivityBarProps<Id extends string> {
  items: Readonly<Record<Id, { readonly label: string; readonly icon: Icon }>>;
  value: Readable<Id | null>;
  renderViewById: Readonly<Record<Id, () => HTMLElement>>;
  onValueChange: (id: Id | null) => void;
  readTitle?: (id: Id) => Reactive<string>;
  readProgress?: (id: Id) => Readable<number | null>;
  footerChild?: Child;
}

export function ActivityBar<Id extends string>({
  items, value, renderViewById, onValueChange, readTitle, readProgress, footerChild
}: ActivityBarProps<Id>): HTMLElement {
  const ids = Object.keys(items) as Id[];
  const activeId = computed(() => ids.find(id => id === value.value) ?? null);
  const mountedId = new Signal<Id | null>(null);

  effect(() => {
    const currentActiveId = activeId.value;

    if (currentActiveId !== null) {
      mountedId.value = currentActiveId;
    }
  });
  const view = (
    <div
      className={ActivityBarClass.view}
      role="region"
      aria-label={computed(() => (activeId.value === null ? "" : items[activeId.value].label))}
      hidden={computed(() => activeId.value === null)}
    >
      <SwitchedView<Id> value={mountedId} render={id => renderViewById[id]()} />
    </div>
  );

  const buttons = ids.map(id => {
    const button = (
      <IconButton
        className={ActivityBarClass.item}
        icon={items[id].icon}
        label={items[id].label}
        title={readTitle?.(id)}
        size="large"
        pressed={computed(() => value.value === id)}
        onClick={() => onValueChange(value.peek() === id ? null : id)}
      />
    );

    button.ariaControlsElements = [view];
    const progress = readProgress?.(id);

    if (progress !== undefined) {
      effect(() => showProgress(button, progress.value));
    }
    return button;
  });
  return (
    <div className={ActivityBarClass.root}>
      <nav className={ActivityBarClass.rail} aria-label="Activities">
        {buttons}
        {footerChild !== undefined && <div className={ActivityBarClass.footer}>{footerChild}</div>}
      </nav>
      {view}
    </div>
  );
}

function showProgress(button: HTMLElement, progress: number | null): void {
  if (progress === null) {
    delete button.dataset.progress;
    button.style.removeProperty(PROGRESS_PROPERTY);
    return;
  }
  button.dataset.progress = String(progress);
  button.style.setProperty(PROGRESS_PROPERTY, `${progress}turn`);
}
