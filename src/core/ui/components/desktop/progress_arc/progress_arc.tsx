import { currentDocument, h } from "@/core/ui/h/h";
import { SVG_NAMESPACE } from "@/core/ui/svg/svg_namespace";

export const ProgressArcClass = {
  root: "fsg-ProgressArc",
  arc: "fsg-ProgressArc-arc"
} as const;

export interface ProgressArcProps {
  label: string;
}

export function ProgressArc({ label }: ProgressArcProps): HTMLElement {
  const ownerDocument = currentDocument();
  const svg = ownerDocument.createElementNS(SVG_NAMESPACE, "svg");
  const circle = ownerDocument.createElementNS(SVG_NAMESPACE, "circle");

  svg.setAttribute("viewBox", "0 0 50 50");
  svg.setAttribute("aria-hidden", "true");
  circle.setAttribute("class", ProgressArcClass.arc);
  circle.setAttribute("cx", "25");
  circle.setAttribute("cy", "25");
  circle.setAttribute("r", "20");
  svg.append(circle);
  return (
    <div className={ProgressArcClass.root} role="progressbar" aria-label={label}>
      {svg}
    </div>
  );
}
