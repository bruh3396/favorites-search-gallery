import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { ScrollBlock } from "@/core/ui/virtual_grid/scroll_block";

interface VirtualGridControls {
  readonly firstVisibleIndex: Readable<number>;
  readonly firstIndexBelowTop: Readable<number>;
  readonly isScrolledToEnd: Readable<boolean>;
  readonly scrollFraction: Readable<number>;
  readonly isScrollable: Readable<boolean>;
  readonly viewportTop: Readable<number>;
  readonly screensToStart: Readable<number>;
  readonly screensToEnd: Readable<number>;
  scrollToIndex: (index: number, scrollBlock: ScrollBlock) => void;
  scrollToFraction: (scrollFraction: number) => void;
  findIndexAtFraction: (scrollFraction: number) => number;
  locate: (key: string) => HTMLElement | undefined;
}

export class VirtualGridHandle {
  public readonly firstVisibleIndex: Readable<number>;
  public readonly firstIndexBelowTop: Readable<number>;
  public readonly isScrolledToEnd: Readable<boolean>;
  public readonly scrollFraction: Readable<number>;
  public readonly isScrollable: Readable<boolean>;
  public readonly viewportTop: Readable<number>;
  public readonly screensToStart: Readable<number>;
  public readonly screensToEnd: Readable<number>;
  private readonly attached = new Signal<VirtualGridControls | undefined>(undefined);

  constructor() {
    this.firstVisibleIndex = computed(() => this.attached.value?.firstVisibleIndex.value ?? 0);
    this.firstIndexBelowTop = computed(() => this.attached.value?.firstIndexBelowTop.value ?? 0);
    this.isScrolledToEnd = computed(() => this.attached.value?.isScrolledToEnd.value ?? false);
    this.scrollFraction = computed(() => this.attached.value?.scrollFraction.value ?? 0);
    this.isScrollable = computed(() => this.attached.value?.isScrollable.value ?? false);
    this.viewportTop = computed(() => this.attached.value?.viewportTop.value ?? 0);
    this.screensToStart = computed(() => this.attached.value?.screensToStart.value ?? Infinity);
    this.screensToEnd = computed(() => this.attached.value?.screensToEnd.value ?? Infinity);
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
