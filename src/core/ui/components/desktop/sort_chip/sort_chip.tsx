import { Readable, computed } from "@/core/utils/reactive/signal";
import { ChipMenu } from "@/core/ui/components/desktop/chip_menu/chip_menu";
import { ControlChoice } from "@/core/ui/components/shared/control/control_choice";
import { OptionMenuItem } from "@/core/ui/components/desktop/option_menu/option_menu_item";
import { h } from "@/core/ui/h/h";

export interface SortChipProps<SortKey> {
  controlChoices: readonly ControlChoice<SortKey>[];
  sortKey: Readable<SortKey | undefined>;
  isSortAscending: Readable<boolean>;
  highlighted: Readable<boolean>;
  directionlessSortKeys?: readonly SortKey[];
  unsortedLabel?: string;
  onSortKeyChange: (sortKey: SortKey) => void;
  onSortAscendingChange: (isSortAscending: boolean) => void;
}

export function SortChip<SortKey>(props: SortChipProps<SortKey>): HTMLElement {
  const {
    controlChoices, sortKey, isSortAscending, highlighted, directionlessSortKeys = [], unsortedLabel = "", onSortKeyChange, onSortAscendingChange
  } = props;
  const isDirectionless = computed(() => sortKey.value !== undefined && directionlessSortKeys.includes(sortKey.value));
  const optionMenuItems: readonly OptionMenuItem[] = [
    ...controlChoices.map((controlChoice): OptionMenuItem => ({
      label: controlChoice.label,
      selected: computed(() => sortKey.value === controlChoice.value),
      onChoose: (): void => onSortKeyChange(controlChoice.value)
    })),
    {
      label: "Ascending",
      selected: isSortAscending,
      disabled: isDirectionless,
      startsGroup: true,
      keepsOpen: true,
      onChoose: (): void => onSortAscendingChange(!isSortAscending.peek())
    }
  ];
  return (
    <ChipMenu
      label="Sort"
      value={computed(() => {
        const selectedControlChoice = controlChoices.find(controlChoice => controlChoice.value === sortKey.value);

        if (selectedControlChoice === undefined) {
          return unsortedLabel;
        }
        return isDirectionless.value ? selectedControlChoice.label : `${selectedControlChoice.label} ${isSortAscending.value ? "↑" : "↓"}`;
      })}
      highlighted={highlighted}
      optionMenuItems={optionMenuItems}
    />
  );
}
