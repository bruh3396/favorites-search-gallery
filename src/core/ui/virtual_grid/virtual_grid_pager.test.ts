import { describe, expect, test } from "vitest";
import { Signal } from "@/core/utils/reactive/signal";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { VirtualGridPager } from "@/core/ui/virtual_grid/virtual_grid_pager";

const COLUMN_COUNT = 3;

class FakeVirtualGridHandle implements Pick<VirtualGridHandle, "firstIndexBelowTop" | "isScrolledToEnd" | "scrollToIndex"> {
  public readonly firstIndexBelowTop = new Signal(COLUMN_COUNT);
  public readonly isScrolledToEnd = new Signal(false);
  public scrolledIndex = 0;

  public scrollToIndex(index: number): void {
    this.scrolledIndex = index;
    this.firstIndexBelowTop.value = (Math.floor(index / COLUMN_COUNT) * COLUMN_COUNT) + COLUMN_COUNT;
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
    test("reports the page holding the last item that begins above the grid's top", () => {
      const { virtualGridPager, fakeVirtualGridHandle } = setup();
      const pageNumbers = [4, 5, 10].map(firstIndexBelowTop => {
        fakeVirtualGridHandle.firstIndexBelowTop.value = firstIndexBelowTop;
        return virtualGridPager.pageNumber.value;
      });

      expect(pageNumbers).toEqual([1, 2, 3]);
    });

    test("jumps to the last page once the grid is scrolled to its end", () => {
      const { virtualGridPager, fakeVirtualGridHandle } = setup();

      fakeVirtualGridHandle.firstIndexBelowTop.value = 6;
      fakeVirtualGridHandle.isScrolledToEnd.value = true;
      expect(virtualGridPager.pageNumber.value).toBe(3);
    });

    test("stays within the pages when the items shrink below the top item", () => {
      const { virtualGridPager, itemCount, fakeVirtualGridHandle } = setup();

      fakeVirtualGridHandle.firstIndexBelowTop.value = 10;
      itemCount.value = 2;
      expect(virtualGridPager.pageNumber.value).toBe(1);
    });
  });

  describe("readPageNumber", () => {
    test("reports the page holding an item", () => {
      const { virtualGridPager } = setup();

      expect([0, 3, 4, 9].map(index => virtualGridPager.readPageNumber(index))).toEqual([1, 1, 2, 3]);
    });

    test("stays within the pages", () => {
      const { virtualGridPager } = setup();

      expect([-1, 40].map(index => virtualGridPager.readPageNumber(index))).toEqual([1, 3]);
    });
  });

  describe("goTo", () => {
    test("scrolls the grid to the page's first item", () => {
      const { virtualGridPager, fakeVirtualGridHandle } = setup();

      virtualGridPager.goTo(3);
      expect(fakeVirtualGridHandle.scrolledIndex).toBe(8);
    });

    test("lands on the page it went to when the page starts mid-row", () => {
      const { virtualGridPager } = setup();

      virtualGridPager.goTo(2);
      expect(virtualGridPager.pageNumber.value).toBe(2);
    });

    test("stays within the pages", () => {
      const { virtualGridPager, fakeVirtualGridHandle } = setup();
      const scrolledIndexes = [0, 9].map(pageNumber => {
        virtualGridPager.goTo(pageNumber);
        return fakeVirtualGridHandle.scrolledIndex;
      });

      expect(scrolledIndexes).toEqual([0, 8]);
    });
  });
});
