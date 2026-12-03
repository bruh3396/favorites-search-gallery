import { History } from "@/core/boundary/ports/history/history";

export interface BackStackDependencies {
  history: History;
}

export class BackStack {
  private readonly closes: (() => void)[] = [];
  private ignoredPopCount = 0;

  constructor(private readonly dependencies: BackStackDependencies) { }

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

  public back(): void {
    if (this.closes.length === 0) {
      return;
    }
    this.unwind(this.closes.length - 1);
    this.ignoredPopCount += 1;
    this.dependencies.history.back(1);
  }

  private unwind(depth: number): void {
    while (this.closes.length > depth) {
      this.closes.pop()!();
    }
  }

  // An entry deeper than the open layers is left over from a reload or reached by Forward: no layer stands behind it
  private leaveStaleEntries(depth: number): void {
    if (depth <= this.closes.length) {
      return;
    }
    this.ignoredPopCount += 1;
    this.dependencies.history.back(depth - this.closes.length);
  }
}
