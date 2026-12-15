import { Icon } from "@/core/ui/components/shared/icon/icon";

export interface AnchoredMenuItem {
  readonly label: string;
  readonly icon?: Icon;
  readonly count?: number;
  readonly status?: string;
  readonly disabled?: boolean;
  readonly startsGroup?: boolean;
  readonly destructive?: boolean;
  onChoose: () => void;
}
