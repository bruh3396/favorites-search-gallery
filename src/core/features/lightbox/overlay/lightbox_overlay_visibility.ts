import { Readable, Signal } from "@/core/utils/reactive/signal";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { doNothing } from "@/core/utils/function/function_utilities";
import { onCleanup } from "@/core/utils/reactive/scope";

export interface LightboxOverlayVisibilityConfiguration {
  readonly idleDelay: number;
  readonly leaveDelay: number;
}

export class LightboxOverlayVisibility {
  private readonly visibleState = new Signal(true);
  private readonly idleDelay: number;
  private readonly leaveDelay: number;
  private readonly scheduler: Pick<Scheduler, "schedule">;
  private holdCount = 0;
  private cancelHide: () => void = doNothing;

  constructor(configuration: LightboxOverlayVisibilityConfiguration, scheduler: Pick<Scheduler, "schedule">) {
    this.idleDelay = configuration.idleDelay;
    this.leaveDelay = configuration.leaveDelay;
    this.scheduler = scheduler;
    onCleanup(() => this.cancelHide());
  }

  public get visible(): Readable<boolean> {
    return this.visibleState;
  }

  public wake(): void {
    this.visibleState.value = true;
    this.scheduleHide(this.idleDelay);
  }

  public leave(): void {
    this.scheduleHide(this.leaveDelay);
  }

  public hold(): void {
    this.holdCount += 1;
    this.cancelHide();
    this.visibleState.value = true;
  }

  public release(): void {
    this.holdCount = Math.max(this.holdCount - 1, 0);
    this.scheduleHide(this.idleDelay);
  }

  private scheduleHide(delay: number): void {
    this.cancelHide();

    if (this.holdCount === 0) {
      this.cancelHide = this.scheduler.schedule(() => {
        this.visibleState.value = false;
      }, delay);
    }
  }
}
