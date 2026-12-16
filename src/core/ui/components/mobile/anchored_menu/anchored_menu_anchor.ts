import { AnchoredMenuItem } from "@/core/ui/components/mobile/anchored_menu/anchored_menu_item";

export interface AnchoredMenuAnchor {
  readonly element: HTMLElement;
  listItems:() => readonly AnchoredMenuItem[];
}
