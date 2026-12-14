import { Readable, computed } from "@/core/utils/reactive/signal";
import { SwitchedView } from "@/core/ui/components/shared/switched_view/switched_view";
import { h } from "@/core/ui/h/h";

export interface ToggledViewProps {
  when: Readable<boolean>;
  render: () => HTMLElement;
}

export function ToggledView({ when, render }: ToggledViewProps): HTMLElement {
  return <SwitchedView<true> value={computed(() => (when.value ? true : null))} render={render} />;
}
