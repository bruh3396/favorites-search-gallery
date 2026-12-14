import { Readable, Signal } from "@/core/utils/reactive/signal";
import { Tab, TabOptions } from "@/core/ui/components/shared/tabs/tab";

export interface TabManagerDependencies<T> {
  dispose: (value: T) => void;
}

export class TabManager<T> {
  readonly #tabs = new Signal<readonly Tab<T>[]>([]);
  readonly #activeTabId = new Signal<string | null>(null);

  constructor(private readonly dependencies: TabManagerDependencies<T>) { }

  public get tabs(): Readable<readonly Tab<T>[]> {
    return this.#tabs;
  }

  public get activeTabId(): Readable<string | null> {
    return this.#activeTabId;
  }

  public open(tabId: string, value: T, { closable = true }: TabOptions = {}): Tab<T> {
    if (this.#tabs.peek().some(tab => tab.id === tabId)) {
      throw new Error(`Tab already exists: ${tabId}`);
    }
    const tab = { id: tabId, value, closable };

    this.#tabs.value = [...this.#tabs.peek(), tab];

    if (this.#activeTabId.peek() === null) {
      this.#activeTabId.value = tabId;
    }
    return tab;
  }

  public activate(tabId: string): void {
    if (this.#tabs.peek().some(tab => tab.id === tabId)) {
      this.#activeTabId.value = tabId;
    }
  }

  public activateRelative(offset: number): void {
    const tabs = this.#tabs.peek();
    const activeIndex = tabs.findIndex(tab => tab.id === this.#activeTabId.peek());

    if (tabs.length > 0) {
      this.#activeTabId.value = tabs[(((activeIndex + offset) % tabs.length) + tabs.length) % tabs.length].id;
    }
  }

  public move(tabId: string, index: number): void {
    const tabs = this.#tabs.peek();
    const tab = tabs.find(candidateTab => candidateTab.id === tabId);

    if (tab === undefined || tabs.indexOf(tab) === index) {
      return;
    }
    const remainingTabs = tabs.filter(candidateTab => candidateTab !== tab);

    this.#tabs.value = [...remainingTabs.slice(0, index), tab, ...remainingTabs.slice(index)];
  }

  public close(tabId: string): void {
    const tabs = this.#tabs.peek();
    const index = tabs.findIndex(tab => tab.id === tabId);

    if (index === -1 || !tabs[index].closable) {
      return;
    }
    const remainingTabs = tabs.filter(tab => tab.id !== tabId);

    this.#tabs.value = remainingTabs;

    if (this.#activeTabId.peek() === tabId) {
      this.#activeTabId.value = (remainingTabs[index] ?? remainingTabs[index - 1])?.id ?? null;
    }
    this.dependencies.dispose(tabs[index].value);
  }
}
