import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { KeyedList } from "@/core/ui/h/keyed_list";
import { LegacyGridSizing } from "@/core/ui/post_grid/legacy/legacy_grid_sizing";
import { MediaItem } from "@/core/domain/media/media_item";
import { Occurrence } from "@/core/utils/reactive/occurrence";
import { Size } from "@/core/utils/geometry/size";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";
import { readLegacyTileSize } from "@/core/ui/post_grid/legacy/legacy_tile_size_reader";
import { tileLegacyGrid } from "@/core/ui/post_grid/legacy/legacy_grid_tiler";

export const LegacyPostGridClass = {
  root: "fsg-LegacyPostGrid"
} as const;

interface LegacyPostGridSettings {
  readonly layout: Readable<GridLayoutKind>;
  readonly columnCount: Readable<number>;
}

export interface LegacyPostGridProps<T extends MediaItem> {
  posts: Readable<readonly T[]>;
  changed: Occurrence<MediaItem>;
  virtualGridHandle: Pick<VirtualGridHandle, "attach">;
  settings: LegacyPostGridSettings;
  readSize: (post: T) => Size;
  sizeObserver: SizeObserver;
  createTile: (post: T, tileSize: Readable<Size>) => HTMLElement;
}

export function LegacyPostGrid<T extends MediaItem>(props: LegacyPostGridProps<T>): HTMLElement {
  const { posts, changed, virtualGridHandle, settings: { layout, columnCount }, readSize, sizeObserver, createTile } = props;
  const root: HTMLElement = <div className={LegacyPostGridClass.root} />;
  const gridWidth = new Signal(0);
  const gridSizing = computed((): LegacyGridSizing => ({ layout: layout.value, columnCount: columnCount.value, gridWidth: gridWidth.value }));
  const list = new KeyedList<T>({
    getKey: (post): string => post.id,
    create: (post): HTMLElement => createTile(post, computed(() => readLegacyTileSize(gridSizing.value, readSize(post))))
  });

  onCleanup(sizeObserver.observe(root, observedSize => {
    gridWidth.value = observedSize.width;
    root.style.setProperty("--fsg-LegacyPostGrid-width", `${observedSize.width}px`);
  }));
  effect(() => tileLegacyGrid(root, list.reconcile(posts.value), { layout: layout.value, columnCount: columnCount.value }));
  onCleanup(changed.on(({ id }) => list.recreate(id)));

  onCleanup(virtualGridHandle.attach({
    topIndex: new Signal(0),
    scrollToIndex: (index, scrollBlock): void => {
      const post = posts.peek().at(index);

      if (index >= 0 && post !== undefined) {
        list.get(post)?.scrollIntoView({ block: scrollBlock, behavior: "instant" });
      }
    },
    locate: (key): HTMLElement | undefined => {
      const post = posts.peek().find(({ id }) => id === key);
      return post === undefined ? undefined : list.get(post);
    }
  }));
  return root;
}
