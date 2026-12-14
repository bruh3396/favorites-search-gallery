import { Readable, effect, untracked } from "@/core/utils/reactive/signal";
import { Scoped, captureScope, onCleanup } from "@/core/utils/reactive/scope";
import { h } from "@/core/ui/h/h";

export const SwitchedViewClass = {
  root: "fsg-SwitchedView"
} as const;

export interface SwitchedViewProps<T> {
  value: Readable<T | null>;
  render: (value: T) => HTMLElement;
}

export function SwitchedView<T>({ value, render }: SwitchedViewProps<T>): HTMLElement {
  const createViewScope = captureScope();
  const root = <div className={SwitchedViewClass.root} />;
  let shown: Scoped<HTMLElement> | null = null;

  effect(() => {
    const currentValue = value.value;

    shown?.dispose();
    shown = currentValue === null ? null : createViewScope(() => untracked(() => render(currentValue)));
    root.replaceChildren(...shown === null ? [] : [shown.result]);
  });
  onCleanup(() => shown?.dispose());
  return root;
}
