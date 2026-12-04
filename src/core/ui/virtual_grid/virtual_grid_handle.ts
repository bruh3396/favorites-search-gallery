import { Readable, Signal, computed } from "@/core/utils/reactive/signal";

type ScrollBlock = Extract<ScrollLogicalPosition, "start" | "center">;

interface VirtualGridControls {
  readonly topIndex: Readable<number>;
  scrollToIndex: (index: number, scrollBlock: ScrollBlock) => void;
  recreate: (key: string) => void;
  locate: (key: string) => HTMLElement | undefined;
}

export class VirtualGridHandle {
  public readonly topIndex: Readable<number>;
  private readonly attached = new Signal<VirtualGridControls | undefined>(undefined);

  constructor() {
    this.topIndex = computed(() => this.attached.value?.topIndex.value ?? 0);
  }

  public scrollToIndex(index: number, scrollBlock: ScrollBlock = "start"): void {
    this.attached.peek()?.scrollToIndex(index, scrollBlock);
  }

  public recreate(key: string): void {
    this.attached.peek()?.recreate(key);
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
