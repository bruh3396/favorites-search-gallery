export interface VisibilityObserver {
  observe: (element: Element, scrollContainer: Element | null, onVisibilityChange: (visible: boolean) => void) => () => void;
}
