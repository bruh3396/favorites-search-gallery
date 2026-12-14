import { Readable, Signal } from "@/core/utils/reactive/signal";
import { Scheduler } from "@/core/utils/time/scheduler";
import { doNothing } from "@/core/utils/function/function_utilities";
import { onCleanup } from "@/core/utils/reactive/scope";

export interface LightboxOverlayVisibilityConfiguration {
  readonly idleDelay: number;
  readonly leaveDelay: number;
}

export class LightboxOverlayVisibility {
  private readonly idleDelay: number;
  private readonly leaveDelay: number;
  private readonly scheduler: Pick<Scheduler, "schedule">;
  private holdCount = 0;
  private cancelHide: () => void = doNothing;
  readonly #visible = new Signal(true);

  constructor(configuration: LightboxOverlayVisibilityConfiguration, scheduler: Pick<Scheduler, "schedule">) {
    this.idleDelay = configuration.idleDelay;
    this.leaveDelay = configuration.leaveDelay;
    this.scheduler = scheduler;
    onCleanup(() => this.cancelHide());
  }

  public get visible(): Readable<boolean> {
    return this.#visible;
  }

  public wake(): void {
    this.#visible.value = true;
    this.scheduleHide(this.idleDelay);
  }

  public leave(): void {
    this.scheduleHide(this.leaveDelay);
  }

  public hold(): void {
    this.holdCount += 1;
    this.cancelHide();
    this.#visible.value = true;
  }

  public release(): void {
    this.holdCount = Math.max(this.holdCount - 1, 0);
    this.scheduleHide(this.idleDelay);
  }

  private scheduleHide(delay: number): void {
    this.cancelHide();

    if (this.holdCount === 0) {
      this.cancelHide = this.scheduler.schedule(() => {
        this.#visible.value = false;
      }, delay);
    }
  }
}
