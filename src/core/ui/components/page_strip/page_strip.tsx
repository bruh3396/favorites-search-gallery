import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { KeyedList } from "@/core/ui/h/keyed_list";
import { h } from "@/core/ui/h/h";

export const PageStripClass = {
  root: "fsg-PageStrip",
  square: "fsg-PageStrip-square",
  cap: "fsg-PageStrip-cap"
} as const;

export interface PageStripProps {
  pages: Readable<ReadonlyMap<number, { readonly status: "loading" | "retrying" | "loaded" }>>;
  shownIndex: Readable<number>;
  lastIndex: Readable<number | null>;
  goTo: (index: number) => void;
}

const MAX_SQUARE_COUNT = 15;

export function PageStrip({ pages, shownIndex, lastIndex, goTo }: PageStripProps): HTMLElement {
  const knownRange = computed(() => {
    const indexes = [...pages.value.keys()];
    return indexes.length === 0 ? { first: 0, last: -1 } : { first: Math.min(...indexes), last: Math.max(...indexes) };
  });
  const squareRange = computed(() => {
    const first = Math.max(
      knownRange.value.first,
      Math.min(shownIndex.value - Math.floor(MAX_SQUARE_COUNT / 2), knownRange.value.last - MAX_SQUARE_COUNT + 1)
    );
    return { first, last: Math.min(knownRange.value.last, first + MAX_SQUARE_COUNT - 1) };
  });
  const renderedSquares = new KeyedList<number>({
    getKey: (index): string => String(index),
    create: (index): HTMLElement => <Square index={index} pages={pages} shownIndex={shownIndex} goTo={goTo} />
  });
  const startCap = (
    <span className={PageStripClass.cap} title={computed(() => `Pages ${knownRange.value.first + 1}–${squareRange.value.first} are in memory`)} />
  );
  const endCap = (
    <span className={PageStripClass.cap} title={computed(() => `Pages ${squareRange.value.last + 2}–${knownRange.value.last + 1} are in memory`)} />
  );
  const unknownSquare = <span className={PageStripClass.square} data-status="unknown" title="More pages" />;
  const root = <nav className={PageStripClass.root} aria-label="Pages" hidden={computed(() => pages.value.size === 0)} />;

  effect(() => {
    const { first, last } = squareRange.value;
    const indexes = Array.from({ length: last - first + 1 }, (_, offset) => first + offset);

    root.replaceChildren(
      ...first > knownRange.value.first ? [startCap] : [],
      ...renderedSquares.reconcile(indexes),
      ...last < knownRange.value.last ? [endCap] : [],
      ...lastIndex.value === null && last === knownRange.value.last ? [unknownSquare] : []
    );
  });
  return root;
}

function Square({ index, pages, shownIndex, goTo }: Omit<PageStripProps, "lastIndex"> & { index: number }): HTMLElement {
  const status = computed(() => pages.value.get(index)?.status ?? "unknown");
  return (
    <button
      className={PageStripClass.square}
      type="button"
      aria-label={`Page ${index + 1}`}
      aria-current={computed(() => (shownIndex.value === index ? "page" : null))}
      data-status={computed(() => (status.value === "loaded" ? null : status.value))}
      title={computed(() => (status.value === "loaded" ? `Page ${index + 1}` : `Page ${index + 1} (${status.value})`))}
      disabled={computed(() => status.value !== "loaded")}
      onClick={() => goTo(index)}
    />
  );
}
