import { Scoped, captureScope } from "@/core/utils/reactive/scope";
import { untracked } from "@/core/utils/reactive/signal";

export interface KeyedListDependencies<T> {
  getKey: (item: T) => string;
  create: (item: T) => HTMLElement;
}

interface KeyedElement<T> {
  readonly item: T;
  readonly element: Scoped<HTMLElement>;
}

export class KeyedList<T> {
  private keyedElements = new Map<string, KeyedElement<T>>();
  private readonly createItemScope = captureScope();

  constructor(private readonly dependencies: KeyedListDependencies<T>) { }

  public reconcile(items: readonly T[]): HTMLElement[] {
    const { getKey } = this.dependencies;
    const keyedElements = new Map<string, KeyedElement<T>>();

    for (const item of items) {
      const key = getKey(item);

      keyedElements.set(key, this.keyedElements.get(key) ?? this.createKeyedElement(item));
    }

    for (const [key, { element }] of this.keyedElements) {
      if (!keyedElements.has(key)) {
        element.dispose();
      }
    }
    this.keyedElements = keyedElements;
    return [...keyedElements.values()].map(({ element }) => element.result);
  }

  public get(item: T): HTMLElement | undefined {
    return this.keyedElements.get(this.dependencies.getKey(item))?.element.result;
  }

  public recreate(key: string): void {
    const previous = this.keyedElements.get(key);

    if (previous === undefined) {
      return;
    }
    const next = this.createKeyedElement(previous.item);

    this.keyedElements.set(key, next);
    previous.element.result.replaceWith(next.element.result);
    previous.element.dispose();
  }

  private createKeyedElement(item: T): KeyedElement<T> {
    return { item, element: this.createItemScope(() => untracked(() => this.dependencies.create(item))) };
  }
}
