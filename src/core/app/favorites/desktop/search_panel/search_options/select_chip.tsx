import { Readable, computed } from "@/core/utils/reactive/signal";
import { ChipMenu } from "@/core/ui/components/desktop/chip_menu/chip_menu";
import { ControlChoice } from "@/core/ui/components/shared/control/control_choice";
import { OptionMenuItem } from "@/core/ui/components/desktop/option_menu/option_menu_item";
import { h } from "@/core/ui/h/h";

export interface SelectChipProps<Value> {
  label: string;
  controlChoices: readonly ControlChoice<Value>[];
  value: Readable<Value>;
  highlighted: Readable<boolean>;
  onValueChange: (value: Value) => void;
}

export function SelectChip<Value>({ label, controlChoices, value, highlighted, onValueChange }: SelectChipProps<Value>): HTMLElement {
  const optionMenuItems = controlChoices.map((controlChoice): OptionMenuItem => ({
    label: controlChoice.label,
    selected: computed(() => value.value === controlChoice.value),
    onChoose: (): void => onValueChange(controlChoice.value)
  }));
  return (
    <ChipMenu
      label={label}
      value={computed(() => controlChoices.find(controlChoice => controlChoice.value === value.value)?.label ?? "")}
      highlighted={highlighted}
      optionMenuItems={optionMenuItems}
    />
  );
}
