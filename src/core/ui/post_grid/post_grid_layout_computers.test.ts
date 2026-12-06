import { describe, expect, test } from "vitest";
import { POST_GRID_LAYOUT_COMPUTERS } from "@/core/ui/post_grid/post_grid_layout_computers";

describe("POST_GRID_LAYOUT_COMPUTERS", () => {
  test("lays the flow layout out in the site's 200 px cells, whatever the column count", () => {
    const gridLayout = POST_GRID_LAYOUT_COMPUTERS.flow([{ width: 1, height: 2 }, { width: 2, height: 1 }], { width: 1_000, columnCount: 8, gap: 4 });

    expect([[...gridLayout.lefts], [...gridLayout.widths]]).toEqual([[0, 210], [200, 200]]);
  });
});
