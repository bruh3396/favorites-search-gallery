import { Child, h } from "@/core/ui/h/h";

export const PostListOverlayClass = {
  root: "fsg-PostListOverlay",
  status: "fsg-PostListOverlay-status",
  side: "fsg-PostListOverlay-side"
} as const;

export interface PostListOverlayProps {
  statusChild: Child;
  dockChild: Child;
  pagerBarChild: Child;
}

export function PostListOverlay({ statusChild, dockChild, pagerBarChild }: PostListOverlayProps): HTMLElement {
  return (
    <div className={PostListOverlayClass.root}>
      <div className={PostListOverlayClass.status}>{statusChild}</div>
      {dockChild}
      <div className={PostListOverlayClass.side}>{pagerBarChild}</div>
    </div>
  );
}
