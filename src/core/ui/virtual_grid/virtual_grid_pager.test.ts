import { describe, expect, test } from "vitest";
import { Signal } from "@/core/utils/reactive/signal";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { VirtualGridPager } from "@/core/ui/virtual_grid/virtual_grid_pager";

class FakeVirtualGridHandle implements Pick<VirtualGridHandle, "topIndex" | "scrollToIndex"> {
  public readonly topIndex = new Signal(0);

  public scrollToIndex(index: number): void {
    this.topIndex.value = index;
  }
}

interface Setup {
  virtualGridPager: VirtualGridPager;
  itemCount: Signal<number>;
  fakeVirtualGridHandle: FakeVirtualGridHandle;
}

function setup(initialItemCount = 10): Setup {
  const itemCount = new Signal(initialItemCount);
  const fakeVirtualGridHandle = new FakeVirtualGridHandle();
  return { virtualGridPager: new VirtualGridPager({ pageSize: 4 }, { itemCount, virtualGridHandle: fakeVirtualGridHandle }), itemCount, fakeVirtualGridHandle };
}

describe("VirtualGridPager", () => {
  describe("pageCount", () => {
    test("counts the pages the items fill, the last one partly", () => {
      expect(setup(10).virtualGridPager.pageCount.value).toBe(3);
    });

    test("counts one page without items", () => {
      expect(setup(0).virtualGridPager.pageCount.value).toBe(1);
    });

    test("follows the item count", () => {
      const { virtualGridPager, itemCount } = setup(10);

      itemCount.value = 20;
      expect(virtualGridPager.pageCount.value).toBe(5);
    });
  });

  describe("pageNumber", () => {
    test("tracks the page holding the grid's top item", () => {
      const { virtualGridPager, fakeVirtualGridHandle } = setup();
      const pageNumbers = [3, 4, 9].map(topIndex => {
        fakeVirtualGridHandle.topIndex.value = topIndex;
        return virtualGridPager.pageNumber.value;
      });

      expect(pageNumbers).toEqual([1, 2, 3]);
    });

    test("stays within the pages when the items shrink below the top item", () => {
      const { virtualGridPager, itemCount, fakeVirtualGridHandle } = setup();

      fakeVirtualGridHandle.topIndex.value = 9;
      itemCount.value = 2;
      expect(virtualGridPager.pageNumber.value).toBe(1);
    });
  });

  describe("goTo", () => {
    test("scrolls the grid to the page's first item", () => {
      const { virtualGridPager, fakeVirtualGridHandle } = setup();

      virtualGridPager.goTo(3);
      expect([fakeVirtualGridHandle.topIndex.value, virtualGridPager.pageNumber.value]).toEqual([8, 3]);
    });

    test("stays within the pages", () => {
      const { virtualGridPager, fakeVirtualGridHandle } = setup();
      const topIndexes = [0, 9].map(pageNumber => {
        virtualGridPager.goTo(pageNumber);
        return fakeVirtualGridHandle.topIndex.value;
      });

      expect(topIndexes).toEqual([0, 8]);
    });
  });
});
