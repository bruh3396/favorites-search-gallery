import { Child, h } from "@/core/ui/h/h";

export const ViewPaneContentClass = {
  root: "fsg-ViewPaneContent",
  body: "fsg-ViewPaneContent-body",
  footer: "fsg-ViewPaneContent-footer"
} as const;

export interface ViewPaneContentProps {
  subheaderChild?: Child;
  footerChild?: Child;
  children?: Child;
}

export function ViewPaneContent({ subheaderChild, footerChild, children }: ViewPaneContentProps): HTMLElement {
  return (
    <div className={ViewPaneContentClass.root}>
      {subheaderChild}
      <div className={ViewPaneContentClass.body}>{children}</div>
      {footerChild !== undefined && <div className={ViewPaneContentClass.footer}>{footerChild}</div>}
    </div>
  );
}
