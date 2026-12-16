import { Scheduler } from "@/core/utils/time/scheduler";
import { clamp } from "@/core/utils/number/number_utilities";

export interface ScrubGestureDependencies {
  scheduler: Pick<Scheduler, "requestFrame">;
  scrollToFraction: (scrollFraction: number) => void;
}

export class ScrubGesture {
  private startScrollFraction: number | undefined;
  private grabOffset = 0;
  private pendingScrollFraction: number | undefined;
  private cancelFrame: (() => void) | undefined;

  constructor(private readonly dependencies: ScrubGestureDependencies) { }

  public begin(scrollFraction: number, grabOffset: number): void {
    this.startScrollFraction ??= scrollFraction;
    this.grabOffset = grabOffset;
  }

  public move(pointerFraction: number): void {
    if (this.startScrollFraction === undefined) {
      return;
    }
    this.pendingScrollFraction = clamp(pointerFraction - this.grabOffset, 0, 1);
    this.cancelFrame ??= this.dependencies.scheduler.requestFrame(() => {
      this.cancelFrame = undefined;
      this.writePendingScrollFraction();
    });
  }

  public finish(): void {
    if (this.startScrollFraction === undefined) {
      return;
    }
    this.cancelFrame?.();
    this.writePendingScrollFraction();
    this.reset();
  }

  public cancel(): void {
    const { startScrollFraction } = this;

    if (startScrollFraction === undefined) {
      return;
    }
    this.cancelFrame?.();
    this.reset();
    this.dependencies.scrollToFraction(startScrollFraction);
  }

  private writePendingScrollFraction(): void {
    if (this.pendingScrollFraction !== undefined) {
      this.dependencies.scrollToFraction(this.pendingScrollFraction);
      this.pendingScrollFraction = undefined;
    }
  }

  private reset(): void {
    this.cancelFrame = undefined;
    this.pendingScrollFraction = undefined;
    this.startScrollFraction = undefined;
    this.grabOffset = 0;
  }
}
