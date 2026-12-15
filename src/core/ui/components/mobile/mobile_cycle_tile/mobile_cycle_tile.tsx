import { ControlChoice } from "@/core/ui/components/shared/control/control_choice";
import { ControlProps } from "@/core/ui/components/shared/control/control_props";
import { Icon } from "@/core/ui/components/shared/icon/icon";
import { MobileTileButton } from "@/core/ui/components/mobile/mobile_tile_button/mobile_tile_button";
import { computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export interface MobileCycleTileProps<Value> extends Pick<ControlProps<Value>, "value" | "onValueChange"> {
  icon: Icon;
  label: string;
  controlChoices: readonly ControlChoice<Value>[];
  offValue?: Value;
}

export function MobileCycleTile<Value>({ icon, label, controlChoices, value, offValue, onValueChange }: MobileCycleTileProps<Value>): HTMLElement {
  const selectedIndex = computed(() => Math.max(controlChoices.findIndex(controlChoice => controlChoice.value === value.value), 0));
  const selectedChoice = computed(() => controlChoices[selectedIndex.value]);
  return (
    <MobileTileButton
      icon={computed(() => selectedChoice.value.icon ?? icon)}
      label={label}
      value={computed(() => selectedChoice.value.label)}
      lit={computed(() => offValue !== undefined && value.value !== offValue)}
      onClick={() => onValueChange(controlChoices[(selectedIndex.peek() + 1) % controlChoices.length].value)}
    />
  );
}
