import { ObservedSize } from "@/core/utils/geometry/observed_size";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";

export class BrowserSizeObserver implements SizeObserver {
  private readonly subscriptions = new Map<Element, Set<(observedSize: ObservedSize) => void>>();

  private readonly observer = new ResizeObserver(entries => {
    for (const entry of entries) {
      const subscriptions = this.subscriptions.get(entry.target);

      if (subscriptions !== undefined) {
        const { width, height } = entry.contentRect;
        const devicePixelWidth = entry.devicePixelContentBoxSize?.[0]?.inlineSize ?? width * devicePixelRatio;

        for (const onResize of [...subscriptions]) {
          onResize({ width, height, devicePixelWidth });
        }
      }
    }
  });

  public observe(element: Element, onResize: (observedSize: ObservedSize) => void): () => void {
    const subscriptions = this.subscriptions.get(element) ?? new Set();
    const subscription = (observedSize: ObservedSize): void => onResize(observedSize);

    subscriptions.add(subscription);
    this.subscriptions.set(element, subscriptions);
    this.observer.observe(element);
    return (): void => {
      subscriptions.delete(subscription);

      if (subscriptions.size === 0) {
        this.subscriptions.delete(element);
        this.observer.unobserve(element);
      }
    };
  }
}
