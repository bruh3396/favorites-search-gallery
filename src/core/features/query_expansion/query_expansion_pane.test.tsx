import { QueryExpansionPane, QueryExpansionPaneClass, QueryExpansionPaneProps } from "@/core/features/query_expansion/query_expansion_pane";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import QUERY_EXPANSION_PANE_CSS from "@/core/features/query_expansion/query_expansion_pane.css?inline";
import { QueryExpansionCandidateRowClass } from "@/core/features/query_expansion/query_expansion_candidate_row";
import { expectClassesStyled } from "@/testing/css_utilities";

type QueryExpansionDouble = QueryExpansionPaneProps<string>["queryExpansion"] & {
  readonly seedTerms: Signal<readonly string[]>;
  readonly emptyReason: Signal<QueryExpansionPaneProps<string>["queryExpansion"]["emptyReason"]["value"]>;
  readonly expansionTerms: Signal<ReadonlySet<string>>;
  readonly candidates: Signal<readonly string[]>;
};

interface Setup {
  pane: HTMLElement;
  queryExpansionDouble: QueryExpansionDouble;
  previewedDocs: () => readonly string[];
  addSeedTerms: (text: string) => void;
  search: (query: string) => void;
  copy: (query: string) => void;
}

function createQueryExpansionDouble(candidates: readonly string[], addedCount = 534): QueryExpansionDouble {
  const seedTerms = new Signal<readonly string[]>(["a"]);
  const expansionTerms = new Signal<ReadonlySet<string>>(new Set());
  const query = computed(() => [...seedTerms.value, ...expansionTerms.value].join(" ~ "));
  return {
    seedTerms,
    expansionTerms,
    candidates: new Signal(candidates),
    query,
    matchedCount: new Signal(1_450),
    addedCount: new Signal(addedCount),
    seedTagCategory: new Signal("artist"),
    emptyReason: new Signal(candidates.length === 0 ? "noStandouts" : undefined),
    addSeedTerm: vi.fn(),
    removeSeedTerm: vi.fn(),
    toggleExpansionTerm: vi.fn((term: string) => {
      const nextExpansionTerms = new Set(expansionTerms.peek());

      if (!nextExpansionTerms.delete(term)) {
        nextExpansionTerms.add(term);
      }
      expansionTerms.value = nextExpansionTerms;
    }),
    toggleAllExpansionTerms: vi.fn(),
    reseed: vi.fn(),
    reset: vi.fn(),
    describeCandidate: term => ({
      term,
      category: term === "c" ? "artist" : "general",
      isExpansionTerm: expansionTerms.value.has(term),
      addedDocs: [`${term}-1`, `${term}-2`]
    })
  };
}

function setup(
  candidates: readonly string[] = ["b", "c", "d"],
  partialQueryExpansionPaneProps: Partial<QueryExpansionPaneProps<string>> = {},
  addedCount?: number
): Setup {
  const queryExpansionDouble = createQueryExpansionDouble(candidates, addedCount);
  let shownPreviewedDocs: Readable<readonly string[]> = new Signal([]);
  let addSeedTerms: (text: string) => void = vi.fn();
  const search = vi.fn<(query: string) => void>();
  const copy = vi.fn<(query: string) => void>();
  const { result } = render(document, () => (
    <QueryExpansionPane<string>
      title="Expand Search"
      queryExpansion={queryExpansionDouble}
      pageSize={2}
      createSeedTermInput={givenAddSeedTerms => {
        addSeedTerms = givenAddSeedTerms;
        return <input /> as HTMLElement;
      }}
      createPreview={previewedDocs => {
        shownPreviewedDocs = previewedDocs;
        return <div /> as HTMLElement;
      }}
      search={search}
      copy={copy}
      {...partialQueryExpansionPaneProps}
    />
  ));
  return { pane: result, queryExpansionDouble, previewedDocs: () => shownPreviewedDocs.value, addSeedTerms: text => addSeedTerms(text), search, copy };
}

function readRows(pane: HTMLElement): HTMLElement[] {
  return [...pane.querySelectorAll<HTMLElement>("[role=\"option\"]")];
}

function readShownTerms(pane: HTMLElement): string[] {
  return readRows(pane).map(row => row.querySelector(`.${QueryExpansionCandidateRowClass.term}`)!.textContent);
}

function readSelectedTerm(pane: HTMLElement): string | undefined {
  return readRows(pane).find(row => row.getAttribute("aria-selected") === "true")?.querySelector(`.${QueryExpansionCandidateRowClass.term}`)?.textContent;
}

function findButton(pane: HTMLElement, label: string): HTMLButtonElement {
  return [...pane.querySelectorAll("button")].find(button => button.textContent === label || button.getAttribute("aria-label") === label)!;
}

function pressKey(pane: HTMLElement, key: string): void {
  pane.querySelector("[role=\"listbox\"]")!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
}

function isShown(element: Element): boolean {
  return element.closest("[hidden]") === null;
}

function isMessageShown(pane: HTMLElement, message: string): boolean {
  return [...pane.querySelectorAll("*")].some(element => element.textContent === message && isShown(element));
}

describe("QueryExpansionPane", () => {
  test("shows a page of candidates, each with the docs it adds", () => {
    const { pane } = setup();

    expect(readShownTerms(pane)).toEqual(["b", "c"]);
    expect(readRows(pane)[0].textContent).toContain("+2");
  });

  test("shows the next page on Show More", () => {
    const { pane } = setup();
    const showMore = findButton(pane, "Show 1 More");

    showMore.click();
    expect(readShownTerms(pane)).toEqual(["b", "c", "d"]);
    expect(isShown(showMore)).toBe(false);
  });

  test("selects the first candidate and previews the docs it adds", () => {
    const { pane, previewedDocs } = setup();

    expect(readSelectedTerm(pane)).toBe("b");
    expect(previewedDocs()).toEqual(["b-1", "b-2"]);
  });

  test("previews nothing when there are no candidates", () => {
    const { previewedDocs } = setup([]);

    expect(previewedDocs()).toEqual([]);
  });

  test("colors each candidate by its category", () => {
    const { pane } = setup();

    const categories = readRows(pane).map(row => row.querySelector<HTMLElement>(`.${QueryExpansionCandidateRowClass.term}`)!.dataset.tagCategory);

    expect(categories).toEqual(["general", "artist"]);
  });

  test("points the list's active descendant at the selected row", () => {
    const { pane } = setup();
    const list = pane.querySelector<HTMLElement>("[role=\"listbox\"]")!;

    expect(list.ariaActiveDescendantElement).toBe(readRows(pane)[0]);
    pressKey(pane, "ArrowDown");
    expect(list.ariaActiveDescendantElement).toBe(readRows(pane)[1]);
  });

  test("selects a clicked row", () => {
    const { pane, previewedDocs } = setup();

    readRows(pane)[1].click();
    expect(readSelectedTerm(pane)).toBe("c");
    expect(previewedDocs()).toEqual(["c-1", "c-2"]);
  });

  test("moves the selection with the arrow keys", () => {
    const { pane } = setup();

    pressKey(pane, "ArrowDown");
    expect(readSelectedTerm(pane)).toBe("c");
    pressKey(pane, "ArrowUp");
    expect(readSelectedTerm(pane)).toBe("b");
  });

  test("checks the selected candidate on Space", () => {
    const { pane, queryExpansionDouble } = setup();

    pressKey(pane, " ");
    expect(queryExpansionDouble.toggleExpansionTerm).toHaveBeenCalledWith("b");
    expect(readRows(pane)[0].querySelector("[role=\"checkbox\"]")!.getAttribute("aria-checked")).toBe("true");
  });

  test("checks a candidate from its row's checkbox", () => {
    const { pane, queryExpansionDouble } = setup();

    readRows(pane)[1].querySelector<HTMLElement>("[role=\"checkbox\"]")!.click();
    expect(queryExpansionDouble.toggleExpansionTerm).toHaveBeenCalledWith("c");
  });

  test("leaves other keys to the page", () => {
    const { pane } = setup();
    const event = new KeyboardEvent("keydown", { key: "a", bubbles: true, cancelable: true });

    pane.querySelector("[role=\"listbox\"]")!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(readSelectedTerm(pane)).toBe("b");
  });

  test("ignores the arrow keys and Space when there are no candidates", () => {
    const { pane, queryExpansionDouble } = setup([]);

    pressKey(pane, "ArrowDown");
    pressKey(pane, " ");
    expect(queryExpansionDouble.toggleExpansionTerm).not.toHaveBeenCalled();
  });

  test("checks the shown candidates from the header", () => {
    const { pane, queryExpansionDouble } = setup();

    findButton(pane, "Shown Tags").click();
    expect(queryExpansionDouble.toggleAllExpansionTerms).toHaveBeenCalledWith(["b", "c"]);
  });

  test("shows the header checkbox as mixed when only some shown candidates are checked", () => {
    const { pane, queryExpansionDouble } = setup();

    queryExpansionDouble.expansionTerms.value = new Set(["b"]);
    expect(findButton(pane, "Shown Tags").getAttribute("aria-checked")).toBe("mixed");
  });

  test("removes a seed term from its chip", () => {
    const { pane, queryExpansionDouble } = setup();

    findButton(pane, "Remove a").click();
    expect(queryExpansionDouble.removeSeedTerm).toHaveBeenCalledWith("a");
  });

  test("adds each word typed in the input as a seed term", () => {
    const { queryExpansionDouble, addSeedTerms } = setup();

    addSeedTerms(" e  *_f ");
    expect(vi.mocked(queryExpansionDouble.addSeedTerm).mock.calls).toEqual([["e"], ["*_f"]]);
  });

  test("searches the query", () => {
    const { pane, search } = setup();

    findButton(pane, "Search").click();
    expect(search).toHaveBeenCalledWith("a");
  });

  test("copies the query", () => {
    const { pane, copy } = setup();

    findButton(pane, "Copy").click();
    expect(copy).toHaveBeenCalledWith("a");
  });

  test("resets from its action, only once a seed term is added", () => {
    const { pane, queryExpansionDouble } = setup();
    const reset = findButton(pane, "Reset");
    const wasDisabled = reset.disabled;

    reset.click();
    queryExpansionDouble.seedTerms.value = [];
    expect([wasDisabled, reset.disabled]).toEqual([false, true]);
    expect(queryExpansionDouble.reset).toHaveBeenCalledOnce();
  });

  test("shows the actions it is given", () => {
    const actionsChild = document.createElement("button");

    actionsChild.textContent = "Extra";
    const { pane } = setup(undefined, { actionsChild });

    expect(pane.contains(actionsChild)).toBe(true);
  });

  test("reseeds only once a candidate is checked", () => {
    const { pane, queryExpansionDouble } = setup();
    const reseed = findButton(pane, "Add Checked Tags");

    expect(reseed.disabled).toBe(true);
    queryExpansionDouble.expansionTerms.value = new Set(["b"]);
    reseed.click();
    expect(queryExpansionDouble.reseed).toHaveBeenCalled();
  });

  test("shows the matched and added counts", () => {
    const { pane } = setup();

    expect(pane.querySelector(`.${QueryExpansionPaneClass.summary}`)!.textContent).toBe("1,450+534");
  });

  test("hides the added count when the query adds nothing", () => {
    const { pane } = setup(["b", "c", "d"], {}, 0);

    expect(pane.querySelector(`.${QueryExpansionPaneClass.summary}`)!.textContent).toBe("1,450");
  });

  test("shows only a request for a tag when there are no seed terms", () => {
    const { pane, queryExpansionDouble } = setup([]);

    queryExpansionDouble.seedTerms.value = [];
    expect([
      isMessageShown(pane, "Add a tag to find related tags"),
      [findButton(pane, "Search"), pane.querySelector("[role=\"listbox\"]")!].map(isShown)
    ]).toEqual([true, [false, false]]);
  });

  test("explains why the seed terms have no related tags, naming their category", () => {
    const { pane, queryExpansionDouble } = setup([]);
    const shownMessages = (["noStandouts", "tooBroad", "tooFew", "noMatches"] as const).map(emptyReason => {
      queryExpansionDouble.emptyReason.value = emptyReason;
      return [
        "No other artist tags stand out",
        "Too broad to compare, try a narrower tag",
        "Too few favorites to compare, add another tag",
        "No favorites match these tags"
      ].find(message => isMessageShown(pane, message));
    });

    expect(shownMessages).toEqual([
      "No other artist tags stand out",
      "Too broad to compare, try a narrower tag",
      "Too few favorites to compare, add another tag",
      "No favorites match these tags"
    ]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(QueryExpansionPaneClass, QUERY_EXPANSION_PANE_CSS);
  });
});
