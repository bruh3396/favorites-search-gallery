import { QueryExpansionPanel, QueryExpansionPanelClass, QueryExpansionPanelProps } from "@/core/features/query_expansion/query_expansion_panel";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import QUERY_EXPANSION_PANEL_CSS from "@/core/features/query_expansion/query_expansion_panel.css?inline";
import { QueryExpansionCandidateRowClass } from "@/core/features/query_expansion/query_expansion_candidate_row";
import { expectClassesStyled } from "@/testing/css_utilities";

type QueryExpansionDouble = QueryExpansionPanelProps<string>["queryExpansion"] & {
  readonly seedTerms: Signal<readonly string[]>;
  readonly emptyReason: Signal<QueryExpansionPanelProps<string>["queryExpansion"]["emptyReason"]["value"]>;
  readonly expansionTerms: Signal<ReadonlySet<string>>;
  readonly candidates: Signal<readonly string[]>;
};

interface Setup {
  panel: HTMLElement;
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
  partialQueryExpansionPanelProps: Partial<QueryExpansionPanelProps<string>> = {},
  addedCount?: number
): Setup {
  const queryExpansionDouble = createQueryExpansionDouble(candidates, addedCount);
  let shownPreviewedDocs: Readable<readonly string[]> = new Signal([]);
  let addSeedTerms: (text: string) => void = vi.fn();
  const search = vi.fn<(query: string) => void>();
  const copy = vi.fn<(query: string) => void>();
  const { result } = render(document, () => (
    <QueryExpansionPanel<string>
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
      {...partialQueryExpansionPanelProps}
    />
  ));
  return { panel: result, queryExpansionDouble, previewedDocs: () => shownPreviewedDocs.value, addSeedTerms: text => addSeedTerms(text), search, copy };
}

function readRows(panel: HTMLElement): HTMLElement[] {
  return [...panel.querySelectorAll<HTMLElement>("[role=\"option\"]")];
}

function readShownTerms(panel: HTMLElement): string[] {
  return readRows(panel).map(row => row.querySelector(`.${QueryExpansionCandidateRowClass.term}`)!.textContent);
}

function readSelectedTerm(panel: HTMLElement): string | undefined {
  return readRows(panel).find(row => row.getAttribute("aria-selected") === "true")?.querySelector(`.${QueryExpansionCandidateRowClass.term}`)?.textContent;
}

function findButton(panel: HTMLElement, label: string): HTMLButtonElement {
  return [...panel.querySelectorAll("button")].find(button => button.textContent === label || button.getAttribute("aria-label") === label)!;
}

function pressKey(panel: HTMLElement, key: string): void {
  panel.querySelector("[role=\"listbox\"]")!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
}

function isShown(element: Element): boolean {
  return element.closest("[hidden]") === null;
}

function isMessageShown(panel: HTMLElement, message: string): boolean {
  return [...panel.querySelectorAll("*")].some(element => element.textContent === message && isShown(element));
}

describe("QueryExpansionPanel", () => {
  test("shows a page of candidates, each with the docs it adds", () => {
    const { panel } = setup();

    expect(readShownTerms(panel)).toEqual(["b", "c"]);
    expect(readRows(panel)[0].textContent).toContain("+2");
  });

  test("shows the next page on Show More", () => {
    const { panel } = setup();
    const showMore = findButton(panel, "Show 1 More");

    showMore.click();
    expect(readShownTerms(panel)).toEqual(["b", "c", "d"]);
    expect(isShown(showMore)).toBe(false);
  });

  test("selects the first candidate and previews the docs it adds", () => {
    const { panel, previewedDocs } = setup();

    expect(readSelectedTerm(panel)).toBe("b");
    expect(previewedDocs()).toEqual(["b-1", "b-2"]);
  });

  test("previews nothing when there are no candidates", () => {
    const { previewedDocs } = setup([]);

    expect(previewedDocs()).toEqual([]);
  });

  test("colors each candidate by its category", () => {
    const { panel } = setup();

    const categories = readRows(panel).map(row => row.querySelector<HTMLElement>(`.${QueryExpansionCandidateRowClass.term}`)!.dataset.tagCategory);

    expect(categories).toEqual(["general", "artist"]);
  });

  test("points the list's active descendant at the selected row", () => {
    const { panel } = setup();
    const list = panel.querySelector<HTMLElement>("[role=\"listbox\"]")!;

    expect(list.ariaActiveDescendantElement).toBe(readRows(panel)[0]);
    pressKey(panel, "ArrowDown");
    expect(list.ariaActiveDescendantElement).toBe(readRows(panel)[1]);
  });

  test("selects a clicked row", () => {
    const { panel, previewedDocs } = setup();

    readRows(panel)[1].click();
    expect(readSelectedTerm(panel)).toBe("c");
    expect(previewedDocs()).toEqual(["c-1", "c-2"]);
  });

  test("moves the selection with the arrow keys", () => {
    const { panel } = setup();

    pressKey(panel, "ArrowDown");
    expect(readSelectedTerm(panel)).toBe("c");
    pressKey(panel, "ArrowUp");
    expect(readSelectedTerm(panel)).toBe("b");
  });

  test("checks the selected candidate on Space", () => {
    const { panel, queryExpansionDouble } = setup();

    pressKey(panel, " ");
    expect(queryExpansionDouble.toggleExpansionTerm).toHaveBeenCalledWith("b");
    expect(readRows(panel)[0].querySelector("[role=\"checkbox\"]")!.getAttribute("aria-checked")).toBe("true");
  });

  test("checks a candidate from its row's checkbox", () => {
    const { panel, queryExpansionDouble } = setup();

    readRows(panel)[1].querySelector<HTMLElement>("[role=\"checkbox\"]")!.click();
    expect(queryExpansionDouble.toggleExpansionTerm).toHaveBeenCalledWith("c");
  });

  test("leaves other keys to the page", () => {
    const { panel } = setup();
    const event = new KeyboardEvent("keydown", { key: "a", bubbles: true, cancelable: true });

    panel.querySelector("[role=\"listbox\"]")!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(readSelectedTerm(panel)).toBe("b");
  });

  test("ignores the arrow keys and Space when there are no candidates", () => {
    const { panel, queryExpansionDouble } = setup([]);

    pressKey(panel, "ArrowDown");
    pressKey(panel, " ");
    expect(queryExpansionDouble.toggleExpansionTerm).not.toHaveBeenCalled();
  });

  test("checks the shown candidates from the header", () => {
    const { panel, queryExpansionDouble } = setup();

    findButton(panel, "Shown Tags").click();
    expect(queryExpansionDouble.toggleAllExpansionTerms).toHaveBeenCalledWith(["b", "c"]);
  });

  test("shows the header checkbox as mixed when only some shown candidates are checked", () => {
    const { panel, queryExpansionDouble } = setup();

    queryExpansionDouble.expansionTerms.value = new Set(["b"]);
    expect(findButton(panel, "Shown Tags").getAttribute("aria-checked")).toBe("mixed");
  });

  test("removes a seed term from its chip", () => {
    const { panel, queryExpansionDouble } = setup();

    findButton(panel, "Remove a").click();
    expect(queryExpansionDouble.removeSeedTerm).toHaveBeenCalledWith("a");
  });

  test("adds each word typed in the input as a seed term", () => {
    const { queryExpansionDouble, addSeedTerms } = setup();

    addSeedTerms(" e  *_f ");
    expect(vi.mocked(queryExpansionDouble.addSeedTerm).mock.calls).toEqual([["e"], ["*_f"]]);
  });

  test("searches the query", () => {
    const { panel, search } = setup();

    findButton(panel, "Search").click();
    expect(search).toHaveBeenCalledWith("a");
  });

  test("copies the query", () => {
    const { panel, copy } = setup();

    findButton(panel, "Copy").click();
    expect(copy).toHaveBeenCalledWith("a");
  });

  test("resets from its action, only once a seed term is added", () => {
    const { panel, queryExpansionDouble } = setup();
    const reset = findButton(panel, "Reset");
    const wasDisabled = reset.disabled;

    reset.click();
    queryExpansionDouble.seedTerms.value = [];
    expect([wasDisabled, reset.disabled]).toEqual([false, true]);
    expect(queryExpansionDouble.reset).toHaveBeenCalledOnce();
  });

  test("shows the actions it is given", () => {
    const actionsChild = document.createElement("button");

    actionsChild.textContent = "Extra";
    const { panel } = setup(undefined, { actionsChild });

    expect(panel.contains(actionsChild)).toBe(true);
  });

  test("reseeds only once a candidate is checked", () => {
    const { panel, queryExpansionDouble } = setup();
    const reseed = findButton(panel, "Add Checked Tags");

    expect(reseed.disabled).toBe(true);
    queryExpansionDouble.expansionTerms.value = new Set(["b"]);
    reseed.click();
    expect(queryExpansionDouble.reseed).toHaveBeenCalled();
  });

  test("shows the matched and added counts", () => {
    const { panel } = setup();

    expect(panel.querySelector(`.${QueryExpansionPanelClass.summary}`)!.textContent).toBe("1,450+534");
  });

  test("hides the added count when the query adds nothing", () => {
    const { panel } = setup(["b", "c", "d"], {}, 0);

    expect(panel.querySelector(`.${QueryExpansionPanelClass.summary}`)!.textContent).toBe("1,450");
  });

  test("shows only a request for a tag when there are no seed terms", () => {
    const { panel, queryExpansionDouble } = setup([]);

    queryExpansionDouble.seedTerms.value = [];
    expect([
      isMessageShown(panel, "Add a tag to find related tags"),
      [findButton(panel, "Search"), panel.querySelector("[role=\"listbox\"]")!].map(isShown)
    ]).toEqual([true, [false, false]]);
  });

  test("explains why the seed terms have no related tags, naming their category", () => {
    const { panel, queryExpansionDouble } = setup([]);
    const shownMessages = (["noStandouts", "tooBroad", "tooFew", "noMatches"] as const).map(emptyReason => {
      queryExpansionDouble.emptyReason.value = emptyReason;
      return [
        "No other artist tags stand out",
        "Too broad to compare, try a narrower tag",
        "Too few favorites to compare, add another tag",
        "No favorites match these tags"
      ].find(message => isMessageShown(panel, message));
    });

    expect(shownMessages).toEqual([
      "No other artist tags stand out",
      "Too broad to compare, try a narrower tag",
      "Too few favorites to compare, add another tag",
      "No favorites match these tags"
    ]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(QueryExpansionPanelClass, QUERY_EXPANSION_PANEL_CSS);
  });
});
