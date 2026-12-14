import { History } from "@/core/boundary/ports/history/history";
import { Signal } from "@/core/utils/reactive/signal";

export interface BackStackDependencies {
  history: History;
}

export class BackStack {
  private readonly closes: (() => void)[] = [];
  private ignoredPopCount = 0;

  constructor(private readonly dependencies: BackStackDependencies) { }

  public get layerCount(): number {
    return this.closes.length;
  }

  public load(): void {
    this.dependencies.history.observePops(depth => {
      if (this.ignoredPopCount > 0) {
        this.ignoredPopCount -= 1;
        return;
      }
      this.unwind(depth);
      this.leaveStaleEntries(depth);
    });
    this.leaveStaleEntries(this.dependencies.history.readDepth());
  }

  public push(close: () => void): void {
    this.closes.push(close);
    this.dependencies.history.push(this.closes.length);
  }

  public openLayer(open: Signal<boolean>): void {
    open.value = true;
    this.push(() => {
      open.value = false;
    });
  }

  public replace(close: () => void): void {
    if (this.closes.length === 0) {
      this.push(close);
      return;
    }
    this.closes.pop()!();
    this.closes.push(close);
  }

  public back(layerCount = 1): void {
    const closedCount = Math.min(layerCount, this.closes.length);

    if (closedCount === 0) {
      return;
    }
    this.unwind(this.closes.length - closedCount);
    this.ignoredPopCount += 1;
    this.dependencies.history.back(closedCount);
  }

  private unwind(depth: number): void {
    while (this.closes.length > depth) {
      this.closes.pop()!();
    }
  }

  private leaveStaleEntries(depth: number): void {
    if (depth <= this.closes.length) {
      return;
    }
    this.ignoredPopCount += 1;
    this.dependencies.history.back(depth - this.closes.length);
  }
}
