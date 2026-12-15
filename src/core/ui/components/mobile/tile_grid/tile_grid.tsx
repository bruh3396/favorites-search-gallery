import { Child, h } from "@/core/ui/h/h";

export const TileGridClass = {
  root: "fsg-TileGrid"
} as const;

export interface TileGridProps {
  children?: Child;
}

export function TileGrid({ children }: TileGridProps): HTMLElement {
  return <div className={TileGridClass.root}>{children}</div>;
}
