const ASPECT_RATIO_PROPERTY = "--fsg-Tile-aspect-ratio";

export function setTileAspectRatio(root: HTMLElement, aspectRatio: number | undefined): void {
  if (aspectRatio !== undefined && root.style.getPropertyValue(ASPECT_RATIO_PROPERTY) === "") {
    root.style.setProperty(ASPECT_RATIO_PROPERTY, String(aspectRatio));
  }
}
