import { Mock, describe, expect, test, vi } from "vitest";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { h, render } from "@/core/ui/h/h";
import { Emitter } from "@/core/utils/reactive/emitter";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { LegacyPostGrid } from "@/core/ui/post_grid/legacy/legacy_post_grid";
import { MediaItem } from "@/core/domain/media/media_item";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { Size } from "@/core/utils/geometry/size";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";

interface Setup {
  element: HTMLElement;
  dispose: () => void;
  posts: Signal<readonly MediaItem[]>;
  changed: Emitter<MediaItem>;
  virtualGridHandle: VirtualGridHandle;
  layout: Signal<GridLayoutKind>;
  columnCount: Signal<number>;
  sizeObserver: MemorySizeObserver;
  createTile: Mock<(mediaItem: MediaItem, tileSize: Readable<Size>) => HTMLElement>;
}

const POST_SIZE: Size = { width: 100, height: 200 };

function createPost(postId: string): MediaItem {
  return { id: postId, media: { kind: "image", locator: `images/${postId}` } };
}

function setup(...postIds: string[]): Setup {
  const posts = new Signal<readonly MediaItem[]>(postIds.map(createPost));
  const changed = new Emitter<MediaItem>();
  const virtualGridHandle = new VirtualGridHandle();
  const layout = new Signal<GridLayoutKind>("grid");
  const columnCount = new Signal(2);
  const sizeObserver = new MemorySizeObserver();
  const createTile = vi.fn<(mediaItem: MediaItem, tileSize: Readable<Size>) => HTMLElement>(mediaItem => <div dataset={{ postId: mediaItem.id }} />);
  const { result: element, dispose } = render(document, () => (
    <LegacyPostGrid
      posts={posts}
      changed={changed}
      virtualGridHandle={virtualGridHandle}
      settings={{ layout, columnCount }}
      readSize={() => POST_SIZE}
      sizeObserver={sizeObserver}
      createTile={createTile}
    />
  ));
  return { element, dispose, posts, changed, virtualGridHandle, layout, columnCount, sizeObserver, createTile };
}

describe("LegacyPostGrid", () => {
  test("draws the tile made for each post", () => {
    const { element } = setup("1", "2", "3");

    expect(element.dataset.layout).toBe("grid");
    expect([...element.children].map(tile => (tile as HTMLElement).dataset.postId)).toEqual(["1", "2", "3"]);
  });

  test("redraws when the posts change, keeping the tiles of posts still shown", () => {
    const { element, posts } = setup("1", "2");
    const second = element.children[1];

    posts.value = [createPost("2"), createPost("3")];
    expect(element.children).toHaveLength(2);
    expect(element.children[0]).toBe(second);
  });

  test("retiles the same tiles when the layout changes", () => {
    const { element, layout } = setup("1", "2", "3");
    const tiles = [...element.children];

    layout.value = "column";
    expect(element.dataset.layout).toBe("column");
    expect([...element.children[0].children, ...element.children[1].children]).toEqual([tiles[0], tiles[2], tiles[1]]);
  });

  test("resizes the tiles without moving them", () => {
    const { element, columnCount } = setup("1", "2");
    const tiles = [...element.children];

    columnCount.value = 3;
    expect(element.style.getPropertyValue("--fsg-LegacyGridTiler-columnCount")).toBe("3");
    expect([...element.children]).toEqual(tiles);
  });

  test("gives each tile a size that follows the grid's measured width, its settings and the post's shape", () => {
    const { element, sizeObserver, columnCount, createTile } = setup("1");
    const tileSize = createTile.mock.calls[0][1];

    expect(tileSize.value).toEqual({ width: 0, height: 0 });
    sizeObserver.resize(element, { width: 500, height: 800, devicePixelWidth: 1_000 });
    expect(tileSize.value).toEqual({ width: 250, height: 500 });
    columnCount.value = 1;
    expect(tileSize.value).toEqual({ width: 500, height: 1_000 });
  });

  test("exposes its measured width so the gap can follow the tile size", () => {
    const { element, sizeObserver } = setup("1");

    sizeObserver.resize(element, { width: 500, height: 800, devicePixelWidth: 1_000 });
    expect(element.style.getPropertyValue("--fsg-LegacyPostGrid-width")).toBe("500px");
  });

  test("redraws the tile of a post that changed in place, keeping the others", () => {
    const { element, changed } = setup("1", "2");
    const [first, second] = [...element.children];

    changed.emit(createPost("1"));
    expect(element.children[0]).not.toBe(first);
    expect(element.children[1]).toBe(second);
  });

  test("lets its handle find the tile of each shown post", () => {
    const { element, posts, virtualGridHandle } = setup("1", "2");

    posts.value = [createPost("2"), createPost("3")];
    expect([virtualGridHandle.locate("3"), virtualGridHandle.locate("1")]).toEqual([element.children[1], undefined]);
  });

  test("scrolls the tile at an index into view through its handle", () => {
    const { element, virtualGridHandle } = setup("1", "2");
    const scrollIntoView = vi.fn();

    (element.children[1] as HTMLElement).scrollIntoView = scrollIntoView;
    virtualGridHandle.scrollToIndex(1, "center");
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "center", behavior: "instant" });
  });

  test("detaches from its handle once disposed", () => {
    const { virtualGridHandle, dispose } = setup("1");

    dispose();
    expect(virtualGridHandle.locate("1")).toBeUndefined();
  });

  test("stops redrawing once disposed", () => {
    const { element, posts, changed, layout, dispose } = setup("1");
    const [tile] = [...element.children];

    dispose();
    posts.value = [createPost("2"), createPost("3")];
    layout.value = "row";
    changed.emit(createPost("1"));
    expect([...element.children]).toEqual([tile]);
    expect(element.dataset.layout).toBe("grid");
  });

  test("stops what a tile follows once the tile is gone", () => {
    const label = new Signal("a");
    const posts = new Signal<readonly MediaItem[]>([createPost("1")]);
    const seen: string[] = [];

    render(document, () => (
      <LegacyPostGrid
        posts={posts}
        changed={new Emitter<MediaItem>()}
        virtualGridHandle={new VirtualGridHandle()}
        settings={{ layout: new Signal<GridLayoutKind>("grid"), columnCount: new Signal(2) }}
        readSize={() => POST_SIZE}
        sizeObserver={new MemorySizeObserver()}
        createTile={() => (
          <button>
            {computed(() => {
              seen.push(label.value);
              return label.value;
            })}
          </button>
        )}
      />
    ));
    posts.value = [];
    label.value = "b";
    expect(seen).toEqual(["a"]);
  });
});
