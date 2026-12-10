import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { ScrollBlock } from "@/core/ui/virtual_grid/scroll_block";

interface VirtualGridControls {
  readonly topIndex: Readable<number>;
  readonly lastTopIndex: Readable<number>;
  readonly isScrolledToEnd: Readable<boolean>;
  readonly scrollFraction: Readable<number>;
  readonly isScrollable: Readable<boolean>;
  readonly viewportTop: Readable<number>;
  scrollToIndex: (index: number, scrollBlock: ScrollBlock) => void;
  scrollToFraction: (scrollFraction: number) => void;
  findIndexAtFraction: (scrollFraction: number) => number;
  locate: (key: string) => HTMLElement | undefined;
}

export class VirtualGridHandle {
  public readonly topIndex: Readable<number>;
  public readonly lastTopIndex: Readable<number>;
  public readonly isScrolledToEnd: Readable<boolean>;
  public readonly scrollFraction: Readable<number>;
  public readonly isScrollable: Readable<boolean>;
  public readonly viewportTop: Readable<number>;
  private readonly attached = new Signal<VirtualGridControls | undefined>(undefined);

  constructor() {
    this.topIndex = computed(() => this.attached.value?.topIndex.value ?? 0);
    this.lastTopIndex = computed(() => this.attached.value?.lastTopIndex.value ?? 0);
    this.isScrolledToEnd = computed(() => this.attached.value?.isScrolledToEnd.value ?? false);
    this.scrollFraction = computed(() => this.attached.value?.scrollFraction.value ?? 0);
    this.isScrollable = computed(() => this.attached.value?.isScrollable.value ?? false);
    this.viewportTop = computed(() => this.attached.value?.viewportTop.value ?? 0);
  }

  public scrollToIndex(index: number, scrollBlock: ScrollBlock = "start"): void {
    this.attached.peek()?.scrollToIndex(index, scrollBlock);
  }

  public scrollToFraction(scrollFraction: number): void {
    this.attached.peek()?.scrollToFraction(scrollFraction);
  }

  public findIndexAtFraction(scrollFraction: number): number {
    return this.attached.peek()?.findIndexAtFraction(scrollFraction) ?? 0;
  }

  public locate(key: string): HTMLElement | undefined {
    return this.attached.peek()?.locate(key);
  }

  public attach(virtualGridControls: VirtualGridControls): () => void {
    this.attached.value = virtualGridControls;
    return () => {
      if (this.attached.peek() === virtualGridControls) {
        this.attached.value = undefined;
      }
    };
  }
}
