import { Signal } from "@/core/utils/reactive/signal";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { doNothing } from "@/core/utils/function/function_utilities";

type VirtualGridControls = Parameters<VirtualGridHandle["attach"]>[0];

export function createVirtualGridControls(partialVirtualGridControls: Partial<VirtualGridControls> = {}): VirtualGridControls {
  return {
    firstVisibleIndex: new Signal(0),
    firstIndexBelowTop: new Signal(0),
    isScrolledToEnd: new Signal(false),
    scrollFraction: new Signal(0),
    isScrollable: new Signal(false),
    viewportTop: new Signal(0),
    screensToStart: new Signal(Infinity),
    screensToEnd: new Signal(Infinity),
    scrollToIndex: doNothing,
    scrollToFraction: doNothing,
    findIndexAtFraction: () => 0,
    locate: () => undefined,
    ...partialVirtualGridControls
  };
}
