import { ScrollHeading, ScrollHeadingConfiguration, updateScrollHeading } from "@/core/app/post_list/desktop/overlay/scroll_heading";
import { describe, expect, test } from "vitest";

const SCROLL_HEADING_CONFIGURATION: ScrollHeadingConfiguration = { turnDistance: 24 };

function followViewportTops(scrollHeading: ScrollHeading, viewportTops: readonly number[]): boolean[] {
  let currentScrollHeading = scrollHeading;
  return viewportTops.map(viewportTop => {
    currentScrollHeading = updateScrollHeading(currentScrollHeading, viewportTop, SCROLL_HEADING_CONFIGURATION);
    return currentScrollHeading.isScrollingDown;
  });
}

describe("updateScrollHeading", () => {
  test("turns down only once the scroll has gone the turn distance past where it last turned", () => {
    expect(followViewportTops({ isScrollingDown: false, turnPosition: 100 }, [110, 123, 124])).toEqual([false, false, true]);
  });

  test("turns up only once the scroll has come back the turn distance from its furthest point", () => {
    expect(followViewportTops({ isScrollingDown: true, turnPosition: 100 }, [300, 290, 277, 276])).toEqual([true, true, true, false]);
  });

  test("ignores a bounce shorter than the turn distance", () => {
    expect(followViewportTops({ isScrollingDown: true, turnPosition: 100 }, [200, 190, 210, 195])).toEqual([true, true, true, true]);
  });

  test("measures a turn from where the scroll turned, not from where it started", () => {
    expect(followViewportTops({ isScrollingDown: true, turnPosition: 0 }, [500, 470, 480, 494])).toEqual([true, false, false, true]);
  });
});
