import { History } from "@/core/boundary/ports/history/history";

export class MemoryHistory implements History {
  private readonly onPops = new Set<(depth: number) => void>();
  private forwardDepths: number[] = [];

  constructor(public readonly depths: number[] = [0]) { }

  public readDepth(): number {
    return this.depths.at(-1)!;
  }

  public push(depth: number): void {
    this.depths.push(depth);
    this.forwardDepths = [];
  }

  public back(count: number): void {
    const leftDepths = this.depths.splice(Math.max(1, this.depths.length - count));

    this.forwardDepths = [...leftDepths, ...this.forwardDepths];
    this.reportPop();
  }

  public forward(count: number): void {
    this.depths.push(...this.forwardDepths.splice(0, count));
    this.reportPop();
  }

  public observePops(onPop: (depth: number) => void): () => void {
    this.onPops.add(onPop);
    return () => this.onPops.delete(onPop);
  }

  private reportPop(): void {
    for (const onPop of this.onPops) {
      onPop(this.readDepth());
    }
  }
}
