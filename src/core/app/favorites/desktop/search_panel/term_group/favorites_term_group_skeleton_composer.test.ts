import { describe, expect, onTestFinished, test } from "vitest";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { Signal } from "@/core/utils/reactive/signal";
import { TERM_GROUP_ASPECT_RATIO } from "@/core/app/favorites/desktop/search_panel/term_group/term_group_aspect_ratio";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { VirtualGridClass } from "@/core/ui/virtual_grid/virtual_grid";
import { composeFavoritesTermGroupSkeleton } from "@/core/app/favorites/desktop/search_panel/term_group/favorites_term_group_skeleton_composer";
import { render } from "@/core/ui/h/h";

function readTileAspectRatios(): string[] {
  const sizeObserver = new MemorySizeObserver();
  const scrollContainer = document.createElement("div");
  const { result: element, dispose } = render(document, () => composeFavoritesTermGroupSkeleton({
    columnCount: new Signal(3), scrollContainer, sizeObserver, scheduler: new MemoryScheduler()
  }));
  const grid = element.querySelector<HTMLElement>(`.${VirtualGridClass.root}`)!;

  onTestFinished(dispose);
  grid.getBoundingClientRect = (): DOMRect => ({ top: 0 }) as DOMRect;
  sizeObserver.resize(grid, { width: 1_000, height: 0 });
  sizeObserver.resize(scrollContainer, { width: 1_000, height: 100_000 });
  return [...element.querySelectorAll<HTMLElement>(`.${TileClass.root}`)].map(tile => tile.style.getPropertyValue("--fsg-Tile-aspect-ratio"));
}

describe("composeFavoritesTermGroupSkeleton", () => {
  test("draws a screenful of placeholder tiles shaped like term group tiles", () => {
    const aspectRatios = readTileAspectRatios();

    expect([aspectRatios.length > 0, new Set(aspectRatios)]).toEqual([true, new Set([String(TERM_GROUP_ASPECT_RATIO)])]);
  });
});
