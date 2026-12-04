import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { KeyedList } from "@/core/ui/h/keyed_list";
import { LegacyGridSizing } from "@/core/ui/post_grid/legacy/legacy_grid_sizing";
import { MediaItem } from "@/core/domain/media/media_item";
import { Occurrence } from "@/core/utils/reactive/occurrence";
import { Size } from "@/core/utils/geometry/size";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { TileLocator } from "@/core/ui/post_grid/tile_locator";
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
  tileLocator?: TileLocator<T>;
  settings: LegacyPostGridSettings;
  readSize: (post: T) => Size;
  sizeObserver: SizeObserver;
  createTile: (post: T, tileSize: Readable<Size>) => HTMLElement;
}

export function LegacyPostGrid<T extends MediaItem>(props: LegacyPostGridProps<T>): HTMLElement {
  const { posts, changed, tileLocator, settings: { layout, columnCount }, readSize, sizeObserver, createTile } = props;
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

  if (tileLocator !== undefined) {
    onCleanup(tileLocator.attach(post => list.get(post)));
  }
  return root;
}
