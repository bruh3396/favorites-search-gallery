export interface PostListAppProps {
  grid: HTMLElement;
  lightboxView: HTMLElement;
  overlay: HTMLElement;
}

export function PostListApp({ grid, lightboxView, overlay }: PostListAppProps): HTMLElement[] {
  return [grid, overlay, lightboxView];
}
