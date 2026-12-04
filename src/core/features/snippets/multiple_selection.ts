import { Readable, Signal, computed } from "@/core/utils/reactive/signal";

export interface MultipleSelectionDependencies<Item> {
  items: Readable<readonly Item[]>;
  getKey: (item: Item) => string;
}

export class MultipleSelection<Item> {
  public readonly selectedItems: Readable<readonly Item[]>;
  public readonly allSelected: Readable<boolean>;
  public readonly partlySelected: Readable<boolean>;
  private readonly selectedKeys = new Signal<ReadonlySet<string>>(new Set());

  constructor(private readonly dependencies: MultipleSelectionDependencies<Item>) {
    const { items } = dependencies;

    this.selectedItems = computed(() => items.value.filter(item => this.isSelected(item)));
    this.allSelected = computed(() => items.value.length > 0 && this.selectedItems.value.length === items.value.length);
    this.partlySelected = computed(() => this.selectedItems.value.length > 0 && !this.allSelected.value);
  }

  public isSelected(item: Item): boolean {
    return this.selectedKeys.value.has(this.dependencies.getKey(item));
  }

  public toggle(item: Item): void {
    const selectedKeys = new Set(this.selectedKeys.peek());
    const key = this.dependencies.getKey(item);

    if (!selectedKeys.delete(key)) {
      selectedKeys.add(key);
    }
    this.selectedKeys.value = selectedKeys;
  }

  public setAllSelected(allSelected: boolean): void {
    const { items, getKey } = this.dependencies;
    const selectedKeys = new Set(this.selectedKeys.peek());

    for (const item of items.peek()) {
      if (allSelected) {
        selectedKeys.add(getKey(item));
      } else {
        selectedKeys.delete(getKey(item));
      }
    }
    this.selectedKeys.value = selectedKeys;
  }

  public clear(): void {
    this.selectedKeys.value = new Set();
  }
}
