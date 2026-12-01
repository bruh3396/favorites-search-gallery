export function applyGlass(root: HTMLElement, { glassEnabled }: { glassEnabled: boolean }): void {
  root.toggleAttribute("data-glass", glassEnabled);
}
