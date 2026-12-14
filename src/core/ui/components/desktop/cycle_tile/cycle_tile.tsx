import { ControlChoice } from "@/core/ui/components/shared/control/control_choice";
import { ControlProps } from "@/core/ui/components/shared/control/control_props";
import { Icon } from "@/core/ui/components/shared/icon/icon";
import { TileButton } from "@/core/ui/components/desktop/tile_button/tile_button";
import { computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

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
    <TileButton
      icon={computed(() => selectedChoice.value.icon ?? icon)}
      label={label}
      value={computed(() => selectedChoice.value.label)}
      lit={computed(() => offValue === undefined || value.value !== offValue)}
      onClick={() => onValueChange(controlChoices[(selectedIndex.peek() + 1) % controlChoices.length].value)}
    />
  );
}
