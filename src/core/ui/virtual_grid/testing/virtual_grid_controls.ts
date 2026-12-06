import { Signal } from "@/core/utils/reactive/signal";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { doNothing } from "@/core/utils/function/function_utilities";

type VirtualGridControls = Parameters<VirtualGridHandle["attach"]>[0];

export function createVirtualGridControls(partialVirtualGridControls: Partial<VirtualGridControls> = {}): VirtualGridControls {
  return {
    topIndex: new Signal(0),
    lastTopIndex: new Signal(0),
    isScrolledToEnd: new Signal(false),
    scrollToIndex: doNothing,
    locate: () => undefined,
    ...partialVirtualGridControls
  };
}
