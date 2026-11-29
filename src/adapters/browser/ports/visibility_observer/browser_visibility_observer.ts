import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";

export interface BrowserVisibilityObserverConfiguration {
  readonly rootMargin: string;
}

export const DEFAULT_BROWSER_VISIBILITY_OBSERVER_CONFIGURATION: BrowserVisibilityObserverConfiguration = {
  rootMargin: "0px 0px 225% 0px"
};

export class BrowserVisibilityObserver implements VisibilityObserver {
  private readonly subscriptions = new Map<Element, { onVisibilityChange:(visible: boolean) => void }>();
  private readonly intersectionObserversByScrollContainer = new Map<Element | null, IntersectionObserver>();

  constructor(private readonly configuration: BrowserVisibilityObserverConfiguration) { }

  public observe(element: Element, scrollContainer: Element | null, onVisibilityChange: (visible: boolean) => void): () => void {
    const intersectionObserver = this.getIntersectionObserver(scrollContainer);
    const subscription = { onVisibilityChange };

    this.subscriptions.set(element, subscription);
    intersectionObserver.observe(element);
    return (): void => {
      if (this.subscriptions.get(element) === subscription) {
        this.subscriptions.delete(element);
        intersectionObserver.unobserve(element);
      }
    };
  }

  private getIntersectionObserver(scrollContainer: Element | null): IntersectionObserver {
    const existingIntersectionObserver = this.intersectionObserversByScrollContainer.get(scrollContainer);

    if (existingIntersectionObserver !== undefined) {
      return existingIntersectionObserver;
    }
    const intersectionObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        this.subscriptions.get(entry.target)?.onVisibilityChange(entry.isIntersecting && entry.intersectionRatio > 0);
      }
    }, { root: scrollContainer, rootMargin: this.configuration.rootMargin });

    this.intersectionObserversByScrollContainer.set(scrollContainer, intersectionObserver);
    return intersectionObserver;
  }
}
