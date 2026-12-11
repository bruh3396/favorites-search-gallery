import { Readable, computed } from "@/core/utils/reactive/signal";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { clamp } from "@/core/utils/number/number_utilities";

export interface VirtualGridPagerConfiguration {
  readonly pageSize: number;
}

export interface VirtualGridPagerDependencies {
  itemCount: Readable<number>;
  virtualGridHandle: Pick<VirtualGridHandle, "firstIndexBelowTop" | "isScrolledToEnd" | "scrollToIndex">;
}

export class VirtualGridPager {
  public readonly pageCount: Readable<number>;
  public readonly pageNumber: Readable<number>;

  constructor(private readonly configuration: VirtualGridPagerConfiguration, private readonly dependencies: VirtualGridPagerDependencies) {
    const { pageSize } = configuration;
    const { itemCount, virtualGridHandle } = dependencies;

    this.pageCount = computed(() => Math.max(1, Math.ceil(itemCount.value / pageSize)));
    this.pageNumber = computed(() => {
      if (virtualGridHandle.isScrolledToEnd.value) {
        return this.pageCount.value;
      }
      return clamp(Math.ceil(virtualGridHandle.firstIndexBelowTop.value / pageSize), 1, this.pageCount.value);
    });
  }

  public readPageNumber(index: number): number {
    return clamp(Math.floor(index / this.configuration.pageSize) + 1, 1, this.pageCount.value);
  }

  public goTo(pageNumber: number): void {
    this.dependencies.virtualGridHandle.scrollToIndex((clamp(pageNumber, 1, this.pageCount.peek()) - 1) * this.configuration.pageSize, "start");
  }
}
