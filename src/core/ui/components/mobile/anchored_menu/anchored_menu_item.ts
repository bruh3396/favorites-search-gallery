import { Icon } from "@/core/ui/components/shared/icon/icon";

export interface AnchoredMenuItem {
  readonly label: string;
  readonly icon?: Icon;
  readonly destructive?: boolean;
  onChoose: () => void;
}
