import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { GridLayout } from "@/core/ui/virtual_grid/layout/grid_layout";
import { Scheduler } from "@/core/utils/time/scheduler";
import { ScrollBlock } from "@/core/ui/virtual_grid/scroll_block";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { clamp } from "@/core/utils/number/number_utilities";
import { findFirstVisibleIndex } from "@/core/ui/virtual_grid/viewport/first_visible_index_finder";
import { findVisibleRange } from "@/core/ui/virtual_grid/viewport/visible_range_finder";

const SUBPIXEL_SLACK = 1;

export interface GridViewportDependencies {
  root: HTMLElement;
  scrollContainer: Element | null;
  width: Readable<number>;
  gridLayout: Readable<GridLayout>;
  sizeObserver: SizeObserver;
  scheduler: Pick<Scheduler, "requestFrame">;
}

export class GridViewport {
  public readonly firstVisibleIndex: Readable<number>;
  public readonly firstIndexBelowTop: Readable<number>;
  public readonly isScrolledToEnd: Readable<boolean>;
  public readonly scrollFraction: Readable<number>;
  public readonly isScrollable: Readable<boolean>;
  public readonly screensToStart: Readable<number>;
  public readonly screensToEnd: Readable<number>;
  private readonly scrollRange: Readable<number>;
  private cancelFrame: (() => void) | undefined;
  private pendingScroll: (() => void) | undefined;
  readonly #top = new Signal(0);
  readonly #height = new Signal(0);

  constructor(private readonly dependencies: GridViewportDependencies) {
    const { gridLayout } = dependencies;

    this.firstVisibleIndex = computed(() => findFirstVisibleIndex(gridLayout.value, this.top.value));
    this.firstIndexBelowTop = computed(() => findFirstIndexBelow(gridLayout.value, this.top.value));
    this.isScrolledToEnd = computed(() => this.top.value > 0 && this.top.value + this.height.value >= gridLayout.value.height - SUBPIXEL_SLACK);
    this.scrollRange = computed(() => Math.max(0, gridLayout.value.height - this.height.value));
    this.scrollFraction = computed(() => (this.scrollRange.value > 0 ? clamp(this.top.value / this.scrollRange.value, 0, 1) : 0));
    this.isScrollable = computed(() => this.height.value > 0 && this.scrollRange.value > SUBPIXEL_SLACK);
    this.screensToStart = computed(() => {
      const height = this.height.value;
      return height > 0 ? Math.max(0, this.top.value) / height : Infinity;
    });
    this.screensToEnd = computed(() => {
      const height = this.height.value;
      return height > 0 ? Math.max(0, gridLayout.value.height - this.top.value - height) / height : Infinity;
    });
  }

  public get top(): Readable<number> {
    return this.#top;
  }

  public get height(): Readable<number> {
    return this.#height;
  }

  public observe(): () => void {
    const { root, scrollContainer, sizeObserver } = this.dependencies;
    const ownerWindow = root.ownerDocument.defaultView!;
    const requestRead = (): void => this.requestRead();
    const scrollTarget = scrollContainer ?? ownerWindow;
    let stopObservingHeight: () => void;

    if (scrollContainer === null) {
      const readWindowHeight = (): void => {
        this.#height.value = ownerWindow.innerHeight;
        this.read();
      };

      readWindowHeight();
      ownerWindow.addEventListener("resize", readWindowHeight);
      stopObservingHeight = (): void => ownerWindow.removeEventListener("resize", readWindowHeight);
    } else {
      stopObservingHeight = sizeObserver.observe(scrollContainer, observedSize => {
        this.#height.value = observedSize.height;
        this.read();
      });
    }
    scrollTarget.addEventListener("scroll", requestRead, { passive: true });
    return () => {
      stopObservingHeight();
      scrollTarget.removeEventListener("scroll", requestRead);
      this.cancelFrame?.();
    };
  }

  public requestRead(): void {
    this.cancelFrame ??= this.dependencies.scheduler.requestFrame(() => {
      this.cancelFrame = undefined;
      this.read();
    });
  }

  public scrollTo(top: number): void {
    const { root, scrollContainer } = this.dependencies;
    const ownerDocument = root.ownerDocument;
    const scroller = scrollContainer ?? ownerDocument.scrollingElement ?? ownerDocument.documentElement;
    const gridTop = root.getBoundingClientRect().top - (scrollContainer?.getBoundingClientRect().top ?? 0) + scroller.scrollTop;

    scroller.scrollTop = Math.max(0, gridTop + top);
  }

  public scrollToIndex(index: number, scrollBlock: ScrollBlock): void {
    this.pendingScroll = (): void => this.scrollToIndexNow(index, scrollBlock);

    if (this.dependencies.width.peek() > 0 && this.height.peek() > 0) {
      this.pendingScroll = undefined;
      this.scrollToIndexNow(index, scrollBlock);
      this.read();
    }
  }

  public scrollToFraction(scrollFraction: number): void {
    this.scrollTo(clamp(scrollFraction, 0, 1) * this.scrollRange.peek());
    this.requestRead();
  }

  public findIndexAtFraction(scrollFraction: number): number {
    const gridLayout = this.dependencies.gridLayout.peek();
    return Math.max(0, findFirstIndexBelow(gridLayout, clamp(scrollFraction, 0, 1) * gridLayout.height) - 1);
  }

  public hasPendingScroll(): boolean {
    return this.pendingScroll !== undefined;
  }

  public applyPendingScroll(): void {
    if (this.pendingScroll === undefined) {
      return;
    }
    this.pendingScroll();
    this.pendingScroll = undefined;
    this.requestRead();
  }

  private read(): void {
    const { root, scrollContainer } = this.dependencies;

    this.#top.value = (scrollContainer?.getBoundingClientRect().top ?? 0) - root.getBoundingClientRect().top;
  }

  private scrollToIndexNow(index: number, scrollBlock: ScrollBlock): void {
    const gridLayout = this.dependencies.gridLayout.peek();

    if (index < 0 || index >= gridLayout.tops.length) {
      return;
    }
    const centering = scrollBlock === "center" ? (this.height.peek() - gridLayout.heights[index]) / 2 : 0;

    this.scrollTo(gridLayout.tops[index] - centering);
  }
}

function findFirstIndexBelow(gridLayout: GridLayout, line: number): number {
  return findVisibleRange(gridLayout, line + SUBPIXEL_SLACK, line + SUBPIXEL_SLACK).end;
}
