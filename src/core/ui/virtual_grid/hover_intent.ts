import { Debouncer } from "@/core/utils/async/debouncer";
import { Point } from "@/core/utils/geometry/point";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";

export interface HoverIntentConfiguration {
  readonly restDelay: number;
  readonly scrollSettleDelay: number;
}

export interface HoverIntentDependencies<Value> {
  scheduler: Pick<Scheduler, "schedule">;
  findValueAt: (point: Point) => Value | undefined;
  onRest: (value: Value) => void;
  onScroll: () => void;
}

export class HoverIntent<Value> {
  private readonly restDebouncer: Debouncer;
  private readonly scrollSettleDebouncer: Debouncer;
  private point: Point | undefined;

  constructor(configuration: HoverIntentConfiguration, private readonly dependencies: HoverIntentDependencies<Value>) {
    const { scheduler } = dependencies;

    this.restDebouncer = new Debouncer({ delay: configuration.restDelay, leading: false }, scheduler);
    this.scrollSettleDebouncer = new Debouncer({ delay: configuration.scrollSettleDelay, leading: false }, scheduler);
  }

  public enter(value: Value): void {
    this.restDebouncer.debounce(() => this.dependencies.onRest(value));
  }

  public leave(): void {
    this.restDebouncer.cancel();
  }

  public observe(scroller: EventTarget): () => void {
    const recordPoint = (event: Event): void => {
      const { clientX, clientY } = event as PointerEvent;

      this.point = { x: clientX, y: clientY };
    };
    const restAfterScroll = (): void => {
      this.restDebouncer.cancel();
      this.dependencies.onScroll();
      this.scrollSettleDebouncer.debounce(() => this.restAtPoint());
    };

    scroller.addEventListener("pointermove", recordPoint, { passive: true });
    scroller.addEventListener("scroll", restAfterScroll, { passive: true });
    return () => {
      scroller.removeEventListener("pointermove", recordPoint);
      scroller.removeEventListener("scroll", restAfterScroll);
      this.restDebouncer.cancel();
      this.scrollSettleDebouncer.cancel();
    };
  }

  private restAtPoint(): void {
    const value = this.point === undefined ? undefined : this.dependencies.findValueAt(this.point);

    if (value !== undefined) {
      this.dependencies.onRest(value);
    }
  }
}
