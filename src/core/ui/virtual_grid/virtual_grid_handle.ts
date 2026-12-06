import { Readable, Signal, computed } from "@/core/utils/reactive/signal";

type ScrollBlock = Extract<ScrollLogicalPosition, "start" | "center">;

interface VirtualGridControls {
  readonly topIndex: Readable<number>;
  readonly lastTopIndex: Readable<number>;
  readonly isScrolledToEnd: Readable<boolean>;
  scrollToIndex: (index: number, scrollBlock: ScrollBlock) => void;
  locate: (key: string) => HTMLElement | undefined;
}

export class VirtualGridHandle {
  public readonly topIndex: Readable<number>;
  public readonly lastTopIndex: Readable<number>;
  public readonly isScrolledToEnd: Readable<boolean>;
  private readonly attached = new Signal<VirtualGridControls | undefined>(undefined);

  constructor() {
    this.topIndex = computed(() => this.attached.value?.topIndex.value ?? 0);
    this.lastTopIndex = computed(() => this.attached.value?.lastTopIndex.value ?? 0);
    this.isScrolledToEnd = computed(() => this.attached.value?.isScrolledToEnd.value ?? false);
  }

  public scrollToIndex(index: number, scrollBlock: ScrollBlock = "start"): void {
    this.attached.peek()?.scrollToIndex(index, scrollBlock);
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
