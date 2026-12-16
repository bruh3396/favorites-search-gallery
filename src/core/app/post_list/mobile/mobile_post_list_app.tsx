import { Child, h } from "@/core/ui/h/h";

export const MobilePostListAppClass = {
  root: "fsg-MobilePostListApp"
} as const;

export interface MobilePostListAppProps {
  children?: Child;
}

export function MobilePostListApp({ children }: MobilePostListAppProps): HTMLElement {
  return <div className={MobilePostListAppClass.root}>{children}</div>;
}
