import { Readable, effect, untracked } from "@/core/utils/reactive/signal";
import { Scoped, captureScope, onCleanup } from "@/core/utils/reactive/scope";
import { h } from "@/core/ui/h/h";

export interface SwitchedViewProps<Id extends string> {
  value: Readable<Id>;
  renderById: Readonly<Record<Id, () => HTMLElement>>;
}

export function SwitchedView<Id extends string>({ value, renderById }: SwitchedViewProps<Id>): HTMLElement {
  const createViewScope = captureScope();
  const root = <div />;
  let shown: Scoped<HTMLElement> | undefined;

  effect(() => {
    const id = value.value;

    shown?.dispose();
    shown = createViewScope(() => untracked(() => renderById[id]()));
    root.replaceChildren(shown.result);
  });
  onCleanup(() => shown?.dispose());
  return root;
}
