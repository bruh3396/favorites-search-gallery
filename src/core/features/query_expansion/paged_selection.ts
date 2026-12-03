import { Readable, Signal, computed } from "@/core/utils/reactive/signal";

export interface PagedSelectionConfiguration {
  readonly pageSize: number;
}

export const DEFAULT_PAGED_SELECTION_CONFIGURATION: PagedSelectionConfiguration = {
  pageSize: 12
};

export interface PagedSelectionDependencies<Item> {
  items: Readable<readonly Item[]>;
}

interface RequestedPage<Item> {
  readonly items: readonly Item[];
  readonly shownCount: number;
}

export class PagedSelection<Item> {
  public readonly shownItems: Readable<readonly Item[]>;
  public readonly nextPageCount: Readable<number>;
  public readonly selectedItem: Readable<Item | undefined>;
  private readonly shownCount: Readable<number>;
  private readonly requestedPage: Signal<RequestedPage<Item>>;
  private readonly requestedSelectedItem = new Signal<Item | undefined>(undefined);

  constructor(
    private readonly configuration: PagedSelectionConfiguration,
    private readonly dependencies: PagedSelectionDependencies<Item>
  ) {
    const { items } = dependencies;

    this.requestedPage = new Signal<RequestedPage<Item>>({ items: items.peek(), shownCount: configuration.pageSize });
    this.shownCount = computed(() => {
      const requestedPage = this.requestedPage.value;
      return requestedPage.items === items.value ? requestedPage.shownCount : configuration.pageSize;
    });
    this.shownItems = computed(() => items.value.slice(0, this.shownCount.value));
    this.nextPageCount = computed(() => Math.max(Math.min(configuration.pageSize, items.value.length - this.shownCount.value), 0));
    this.selectedItem = computed(() => {
      const requestedSelectedItem = this.requestedSelectedItem.value;
      const isShown = requestedSelectedItem !== undefined && this.shownItems.value.includes(requestedSelectedItem);
      return isShown ? requestedSelectedItem : this.shownItems.value[0];
    });
  }

  public showMore(): void {
    this.requestedPage.value = { items: this.dependencies.items.peek(), shownCount: this.shownCount.peek() + this.configuration.pageSize };
  }

  public select(item: Item): void {
    this.requestedSelectedItem.value = item;
  }

  public selectRelative(offset: number): void {
    const shownItems = this.shownItems.peek();
    const selectedItem = this.selectedItem.peek();

    if (selectedItem === undefined) {
      return;
    }
    const index = Math.min(Math.max(shownItems.indexOf(selectedItem) + offset, 0), shownItems.length - 1);

    this.requestedSelectedItem.value = shownItems[index];
  }
}
