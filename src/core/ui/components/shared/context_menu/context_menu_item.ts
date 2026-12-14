import { Icon } from "@/core/ui/components/shared/icon/icon";

export interface ContextMenuItem {
  readonly label: string;
  readonly icon?: Icon;
  readonly shortcut?: string;
  readonly count?: number;
  readonly status?: string;
  readonly checked?: boolean;
  readonly disabled?: boolean;
  readonly startsGroup?: boolean;
  onChoose: () => void;
}
