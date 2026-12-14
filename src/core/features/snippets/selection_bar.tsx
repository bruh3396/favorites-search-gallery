import { Child, h } from "@/core/ui/h/h";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { Checkbox } from "@/core/ui/components/desktop/checkbox/checkbox";
import { Chip } from "@/core/ui/components/desktop/chip/chip";

export const SelectionBarClass = {
  root: "fsg-SelectionBar",
  count: "fsg-SelectionBar-count"
} as const;

export interface SelectionBarProps {
  selectedCount: Readable<number>;
  allSelected: Readable<boolean>;
  partlySelected: Readable<boolean>;
  onAllSelectedChange: (allSelected: boolean) => void;
  cancel: () => void;
  actionsChild?: Child;
}

export function SelectionBar({ selectedCount, allSelected, partlySelected, onAllSelectedChange, cancel, actionsChild }: SelectionBarProps): HTMLElement {
  return (
    <div className={SelectionBarClass.root}>
      <Checkbox label="Select All" value={allSelected} mixed={partlySelected} onValueChange={onAllSelectedChange} />
      <span className={SelectionBarClass.count}>{computed(() => `${selectedCount.value} selected`)}</span>
      {actionsChild}
      <Chip label="Cancel" onClick={cancel} />
    </div>
  );
}
