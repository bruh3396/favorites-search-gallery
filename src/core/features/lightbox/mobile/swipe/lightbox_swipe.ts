import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { LightboxNeighbors } from "@/core/features/lightbox/navigation/lightbox_neighbors";
import { MediaItem } from "@/core/domain/media/media_item";
import { Point } from "@/core/utils/geometry/point";
import { Scheduler } from "@/core/utils/time/scheduler";
import { Size } from "@/core/utils/geometry/size";
import { onCleanup } from "@/core/utils/reactive/scope";

export interface LightboxSwipeConfiguration {
  readonly lockDistance: number;
  readonly pageFraction: number;
  readonly pageGap: number;
  readonly flingSpeed: number;
  readonly dismissDistance: number;
  readonly resistance: number;
  readonly settleDuration: number;
  readonly velocityWindow: number;
}

export const DEFAULT_LIGHTBOX_SWIPE_CONFIGURATION: LightboxSwipeConfiguration = {
  lockDistance: 10,
  pageFraction: 0.25,
  pageGap: 16,
  flingSpeed: 0.4,
  dismissDistance: 120,
  resistance: 0.3,
  settleDuration: 250,
  velocityWindow: 100
};

export interface LightboxSwipeDependencies {
  scheduler: Pick<Scheduler, "now" | "schedule">;
  frameSize: Readable<Size>;
  neighbors: Readable<LightboxNeighbors<MediaItem>>;
  goToNext: () => Promise<void>;
  goToPrevious: () => Promise<void>;
  close: () => void;
  onTap: () => void;
}

type Axis = "horizontal" | "vertical";

interface Sample {
  readonly point: Point;
  readonly time: number;
}

interface MutableDrag {
  readonly startPoint: Point;
  axis: Axis | undefined;
  samples: Sample[];
}

const ORIGIN: Point = { x: 0, y: 0 };

export class LightboxSwipe {
  public readonly dismissProgress: Readable<number>;
  private mutableDrag: MutableDrag | undefined;
  private finishSettle: (() => void) | undefined;
  private cancelSettle: (() => void) | undefined;
  readonly #offset = new Signal<Point>(ORIGIN);
  readonly #isSettling = new Signal(false);

  constructor(private readonly configuration: LightboxSwipeConfiguration, private readonly dependencies: LightboxSwipeDependencies) {
    this.dismissProgress = computed(() => {
      const { height } = dependencies.frameSize.value;
      return height === 0 ? 0 : Math.min(1, Math.max(0, this.#offset.value.y / height));
    });
    onCleanup(() => this.cancelSettle?.());
  }

  public get offset(): Readable<Point> {
    return this.#offset;
  }

  public get isSettling(): Readable<boolean> {
    return this.#isSettling;
  }

  public press(point: Point): void {
    this.finishSettle?.();
    this.mutableDrag = { startPoint: point, axis: undefined, samples: [{ point, time: this.dependencies.scheduler.now() }] };
  }

  public move(point: Point): void {
    const mutableDrag = this.mutableDrag;

    if (mutableDrag === undefined) {
      return;
    }
    this.record(mutableDrag, point);
    const deltaPoint = subtract(point, mutableDrag.startPoint);

    mutableDrag.axis ??= this.lockAxis(deltaPoint);

    if (mutableDrag.axis !== undefined) {
      this.#offset.value = this.resist(mutableDrag.axis, deltaPoint);
    }
  }

  public release(point: Point): void {
    const mutableDrag = this.mutableDrag;

    if (mutableDrag === undefined) {
      return;
    }
    this.mutableDrag = undefined;
    this.record(mutableDrag, point);

    if (mutableDrag.axis === undefined) {
      this.dependencies.onTap();
      return;
    }
    const deltaPoint = subtract(point, mutableDrag.startPoint);
    const velocityPoint = measureVelocity(mutableDrag.samples);

    if (mutableDrag.axis === "horizontal") {
      this.releaseHorizontal(deltaPoint.x, velocityPoint.x);
    } else {
      this.releaseVertical(deltaPoint.y, velocityPoint.y);
    }
  }

  public cancel(): void {
    if (this.mutableDrag === undefined) {
      return;
    }
    this.mutableDrag = undefined;
    this.settle(ORIGIN);
  }

  public reset(): void {
    this.cancelSettle?.();
    this.cancelSettle = undefined;
    this.finishSettle = undefined;
    this.mutableDrag = undefined;
    this.#isSettling.value = false;
    this.#offset.value = ORIGIN;
  }

  private lockAxis(point: Point): Axis | undefined {
    if (Math.hypot(point.x, point.y) < this.configuration.lockDistance) {
      return undefined;
    }
    return Math.abs(point.x) >= Math.abs(point.y) ? "horizontal" : "vertical";
  }

  private resist(axis: Axis, point: Point): Point {
    const { resistance } = this.configuration;

    if (axis === "vertical") {
      return { x: 0, y: point.y < 0 ? point.y * resistance : point.y };
    }
    return { x: this.findNeighbor(point.x) === undefined ? point.x * resistance : point.x, y: 0 };
  }

  private findNeighbor(deltaX: number): MediaItem | undefined {
    const { previous: previousMediaItem, next: nextMediaItem } = this.dependencies.neighbors.peek();
    return deltaX < 0 ? nextMediaItem : previousMediaItem;
  }

  private releaseHorizontal(deltaX: number, velocityX: number): void {
    const { pageFraction, pageGap, flingSpeed } = this.configuration;
    const { width } = this.dependencies.frameSize.peek();
    const isFlung = Math.abs(velocityX) > flingSpeed && Math.sign(velocityX) === Math.sign(deltaX);
    const isTurned = Math.abs(deltaX) > width * pageFraction || isFlung;

    if (!isTurned || this.findNeighbor(deltaX) === undefined) {
      this.settle(ORIGIN);
      return;
    }
    const goToNeighbor = deltaX < 0 ? this.dependencies.goToNext : this.dependencies.goToPrevious;

    this.settle({ x: Math.sign(deltaX) * (width + pageGap), y: 0 }, () => {
      goToNeighbor().catch(console.error);
    });
  }

  private releaseVertical(deltaY: number, velocityY: number): void {
    const { flingSpeed, dismissDistance } = this.configuration;

    if (deltaY > dismissDistance || (velocityY > flingSpeed && deltaY > 0)) {
      this.dependencies.close();
      return;
    }
    this.settle(ORIGIN);
  }

  private settle(point: Point, onSettled?: () => void): void {
    const finish = (): void => {
      this.cancelSettle?.();
      this.cancelSettle = undefined;
      this.finishSettle = undefined;
      this.#isSettling.value = false;
      this.#offset.value = ORIGIN;
      onSettled?.();
    };

    this.#isSettling.value = true;
    this.#offset.value = point;
    this.finishSettle = finish;
    this.cancelSettle = this.dependencies.scheduler.schedule(finish, this.configuration.settleDuration);
  }

  private record(mutableDrag: MutableDrag, point: Point): void {
    const time = this.dependencies.scheduler.now();

    mutableDrag.samples = [...mutableDrag.samples.filter(sample => time - sample.time <= this.configuration.velocityWindow), { point, time }];
  }
}

function subtract(point: Point, otherPoint: Point): Point {
  return { x: point.x - otherPoint.x, y: point.y - otherPoint.y };
}

function measureVelocity(samples: readonly Sample[]): Point {
  const firstSample = samples[0];
  const lastSample = samples.at(-1);

  if (firstSample === undefined || lastSample === undefined || lastSample.time === firstSample.time) {
    return ORIGIN;
  }
  const duration = lastSample.time - firstSample.time;
  return { x: (lastSample.point.x - firstSample.point.x) / duration, y: (lastSample.point.y - firstSample.point.y) / duration };
}
