import { Icon, createIcon } from "@/core/ui/components/icon/icon";
import { ControlChoice } from "@/core/ui/components/control/control_choice";
import { ControlProps } from "@/core/ui/components/control/control_props";
import { computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export const CycleTileClass = {
  root: "fsg-CycleTile",
  icon: "fsg-CycleTile-icon",
  label: "fsg-CycleTile-label",
  value: "fsg-CycleTile-value"
} as const;

export interface CycleTileProps<Value> extends Pick<ControlProps<Value>, "value" | "onValueChange"> {
  icon: Icon;
  label: string;
  controlChoices: readonly ControlChoice<Value>[];
  offValue?: Value;
}

export function CycleTile<Value>({ icon, label, controlChoices, value, offValue, onValueChange }: CycleTileProps<Value>): HTMLElement {
  const selectedIndex = computed(() => Math.max(controlChoices.findIndex(controlChoice => controlChoice.value === value.value), 0));
  const selectedChoice = computed(() => controlChoices[selectedIndex.value]);
  return (
    <button
      className={CycleTileClass.root}
      type="button"
      aria-label={computed(() => `${label}: ${selectedChoice.value.label}`)}
      data-lit={computed(() => (offValue !== undefined && value.value === offValue ? null : ""))}
      onClick={() => onValueChange(controlChoices[(selectedIndex.peek() + 1) % controlChoices.length].value)}
    >
      {createIcon(computed(() => selectedChoice.value.icon ?? icon), CycleTileClass.icon)}
      <span className={CycleTileClass.label}>{label}</span>
      <span className={CycleTileClass.value}>{computed(() => selectedChoice.value.label)}</span>
    </button>
  );
}
