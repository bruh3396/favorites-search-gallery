import { describe, expect, test } from "vitest";
import { StringInterner } from "@/core/utils/string/string_interner";
import { StringListColumn } from "@/core/features/favorites/collection/string_list_column";

interface Setup {
  stringListColumn: StringListColumn;
  store: (strings: readonly string[]) => number;
}

function setup(): Setup {
  const stringListColumn = new StringListColumn(new StringInterner());
  let nextSlot = 0;

  function store(strings: readonly string[]): number {
    const slot = nextSlot;

    stringListColumn.write(slot, strings);
    nextSlot += 1;
    return slot;
  }
  return { stringListColumn, store };
}

function storeDistinctStrings(store: (strings: readonly string[]) => number, count: number): void {
  for (let i = 0; i < count; i += 1) {
    store([`value-${i}`]);
  }
}

describe("StringListColumn", () => {
  describe("read", () => {
    test("loads a single stored string", () => {
      const { stringListColumn, store } = setup();

      expect(stringListColumn.read(store(["apple"]))).toEqual(["apple"]);
    });

    test("loads multiple stored strings", () => {
      const { stringListColumn, store } = setup();

      expect(stringListColumn.read(store(["apple", "banana", "cherry"]))).toEqual(["apple", "banana", "cherry"]);
    });

    test("loads repeated strings", () => {
      const { stringListColumn, store } = setup();

      expect(stringListColumn.read(store(["apple", "banana", "apple"]))).toEqual(["apple", "banana", "apple"]);
    });
  });

  describe("write", () => {
    test("reuses existing string ids", () => {
      const { stringListColumn, store } = setup();
      const first = store(["apple"]);
      const second = store(["apple"]);

      expect(stringListColumn.read(first)).toEqual(["apple"]);
      expect(stringListColumn.read(second)).toEqual(["apple"]);
    });

    test("stores strings for separate items", () => {
      const { stringListColumn, store } = setup();
      const first = store(["apple"]);
      const second = store(["banana"]);

      expect(stringListColumn.read(first)).toEqual(["apple"]);
      expect(stringListColumn.read(second)).toEqual(["banana"]);
    });

    test("grows slot capacity when writing beyond the initial capacity", () => {
      const { stringListColumn, store } = setup();
      let slot = -1;

      for (let i = 0; i < 1_025; i += 1) {
        slot = store([`value-${i}`]);
      }
      expect(stringListColumn.read(slot)).toEqual(["value-1024"]);
    });

    test("keeps spans correct with different string counts", () => {
      const { stringListColumn, store } = setup();
      const first = store(["apple", "banana"]);
      const second = store(["cherry"]);
      const third = store(["date", "quux", "corge"]);

      expect(stringListColumn.read(first)).toEqual(["apple", "banana"]);
      expect(stringListColumn.read(second)).toEqual(["cherry"]);
      expect(stringListColumn.read(third)).toEqual(["date", "quux", "corge"]);
    });

    test("grows string capacity past a single doubling in one store", () => {
      const { stringListColumn, store } = setup();
      const strings = Array.from({ length: 5_000 }, (_, i) => `value-${i}`);

      expect(stringListColumn.read(store(strings))).toEqual(strings);
    });

    test("promotes string ids from Uint16 to Uint32", () => {
      const { stringListColumn, store } = setup();

      storeDistinctStrings(store, 65_536);

      for (let i = 65_536; i < 65_536 + 25; i += 1) {
        expect(stringListColumn.read(store([`value-${i}`]))).toEqual([`value-${i}`]);
      }
    });
  });

  describe("compact", () => {
    test("unpacks a Uint32-sized vocabulary", () => {
      const { stringListColumn, store } = setup();

      storeDistinctStrings(store, 65_536);
      stringListColumn.compact();
      const slot = store(["value-65536", "value-0"]);

      expect(stringListColumn.read(0)).toEqual(["value-0"]);
      expect(stringListColumn.read(65_535)).toEqual(["value-65535"]);
      expect(stringListColumn.read(slot)).toEqual(["value-65536", "value-0"]);
    });

    test("keeps strings loadable after packing the string ids", () => {
      const { stringListColumn, store } = setup();
      const first = store(["apple", "banana", "cherry"]);
      const second = store(["cherry", "date"]);
      const third = store(["apple"]);

      stringListColumn.compact();
      expect(stringListColumn.read(first)).toEqual(["apple", "banana", "cherry"]);
      expect(stringListColumn.read(second)).toEqual(["cherry", "date"]);
      expect(stringListColumn.read(third)).toEqual(["apple"]);
    });

    test.each([1, 2, 3, 255, 256, 257, 4_097])("round-trips every string of a %i-string vocabulary", vocabularySize => {
      const { stringListColumn, store } = setup();
      const strings = Array.from({ length: vocabularySize }, (_, i) => `value-${i}`);
      const slots = strings.map(value => store([value]));
      const mixed = store(strings.toReversed().slice(0, 9));

      stringListColumn.compact();
      expect(slots.map(slot => stringListColumn.read(slot)[0])).toEqual(strings);
      expect(stringListColumn.read(mixed)).toEqual(strings.toReversed().slice(0, 9));
    });

    test("round-trips a large vocabulary", () => {
      const { stringListColumn, store } = setup();
      const indices: number[] = [];

      for (let i = 0; i < 5_000; i += 1) {
        indices.push(store([`value-${i}`, `shared-${i % 7}`]));
      }
      stringListColumn.compact();

      for (let i = 0; i < indices.length; i += 1) {
        expect(stringListColumn.read(indices[i])).toEqual([`value-${i}`, `shared-${i % 7}`]);
      }
    });

    test("unpacks to store and read new strings afterwards", () => {
      const { stringListColumn, store } = setup();
      const before = store(["apple", "banana"]);

      stringListColumn.compact();
      const after = store(["cherry", "date"]);

      expect(stringListColumn.read(before)).toEqual(["apple", "banana"]);
      expect(stringListColumn.read(after)).toEqual(["cherry", "date"]);
    });

    test("reuses existing string ids for strings stored afterwards", () => {
      const { stringListColumn, store } = setup();
      const before = store(["apple", "banana"]);

      stringListColumn.compact();
      const after = store(["apple", "cherry"]);

      expect(stringListColumn.read(before)).toEqual(["apple", "banana"]);
      expect(stringListColumn.read(after)).toEqual(["apple", "cherry"]);
    });

    test("keeps a mix of pre- and post-compact strings loadable after a second compact", () => {
      const { stringListColumn, store } = setup();
      const first = store(["apple", "banana"]);

      expect(stringListColumn.read(first)).toEqual(["apple", "banana"]);
      stringListColumn.compact();
      expect(stringListColumn.read(first)).toEqual(["apple", "banana"]);
      const second = store(["banana", "cherry", "date"]);

      expect(stringListColumn.read(first)).toEqual(["apple", "banana"]);
      expect(stringListColumn.read(second)).toEqual(["banana", "cherry", "date"]);
      stringListColumn.compact();
      expect(stringListColumn.read(first)).toEqual(["apple", "banana"]);
      expect(stringListColumn.read(second)).toEqual(["banana", "cherry", "date"]);
    });
  });

  describe("trim", () => {
    test("keeps stored strings readable when trimming to the stored count", () => {
      const { stringListColumn, store } = setup();
      const first = store(["apple", "banana"]);
      const second = store(["cherry"]);

      stringListColumn.trim(2);
      expect(stringListColumn.read(first)).toEqual(["apple", "banana"]);
      expect(stringListColumn.read(second)).toEqual(["cherry"]);
    });

    test("grows again afterwards", () => {
      const { stringListColumn, store } = setup();
      const first = store(["apple"]);

      stringListColumn.trim(1);
      const second = store(["banana"]);

      expect(stringListColumn.read(first)).toEqual(["apple"]);
      expect(stringListColumn.read(second)).toEqual(["banana"]);
    });

    test("keeps stored strings readable when trimming to the current capacity", () => {
      const { stringListColumn, store } = setup();
      const first = store(["apple"]);

      stringListColumn.trim(1_024);
      expect(stringListColumn.read(first)).toEqual(["apple"]);
    });
  });
});
