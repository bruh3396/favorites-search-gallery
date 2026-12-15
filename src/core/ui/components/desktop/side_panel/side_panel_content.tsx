import { Child, h } from "@/core/ui/h/h";

export const SidePanelContentClass = {
  root: "fsg-SidePanelContent",
  body: "fsg-SidePanelContent-body",
  footer: "fsg-SidePanelContent-footer"
} as const;

export interface SidePanelContentProps {
  subheaderChild?: Child;
  footerChild?: Child;
  children?: Child;
}

export function SidePanelContent({ subheaderChild, footerChild, children }: SidePanelContentProps): HTMLElement {
  return (
    <div className={SidePanelContentClass.root}>
      {subheaderChild}
      <div className={SidePanelContentClass.body}>{children}</div>
      {footerChild !== undefined && <div className={SidePanelContentClass.footer}>{footerChild}</div>}
    </div>
  );
}
