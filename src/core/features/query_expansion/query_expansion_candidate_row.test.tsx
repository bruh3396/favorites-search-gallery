import { QueryExpansionCandidateRow, QueryExpansionCandidateRowClass, QueryExpansionCandidateRowProps } from "@/core/features/query_expansion/query_expansion_candidate_row";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import QUERY_EXPANSION_CANDIDATE_ROW_CSS from "@/core/features/query_expansion/query_expansion_candidate_row.css?inline";
import { QueryExpansionCandidate } from "@/core/features/query_expansion/query_expansion_candidate";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

function setup(partialQueryExpansionCandidateRowProps: Partial<QueryExpansionCandidateRowProps> = {}): HTMLElement {
  return render(document, () => (
    <QueryExpansionCandidateRow
      queryExpansionCandidate={new Signal({
        term: "a_variant",
        category: "artist",
        isExpansionTerm: false,
        addedDocs: Array.from({ length: 1_234 }, (_, index) => index)
      })}
      selected={new Signal(false)}
      select={vi.fn()}
      toggleExpansionTerm={vi.fn()}
      {...partialQueryExpansionCandidateRowProps}
    />
  )).result;
}

function findCheckbox(row: HTMLElement): HTMLButtonElement {
  return row.querySelector<HTMLButtonElement>("[role=\"checkbox\"]")!;
}

describe("QueryExpansionCandidateRow", () => {
  test("shows the term in its category and the docs it adds", () => {
    const row = setup();
    const term = row.querySelector<HTMLElement>(`.${QueryExpansionCandidateRowClass.term}`)!;

    expect(term.textContent).toBe("a_variant");
    expect(term.dataset.tagCategory).toBe("artist");
    expect(row.querySelector(`.${QueryExpansionCandidateRowClass.added}`)!.textContent).toBe("+1,234");
  });

  test("follows its candidate's expansion term state and added docs", () => {
    const queryExpansionCandidate = new Signal<QueryExpansionCandidate<number>>({
      term: "a_variant", category: "general", isExpansionTerm: false, addedDocs: [1, 2]
    });
    const row = setup({ queryExpansionCandidate });

    queryExpansionCandidate.value = { term: "a_variant", category: "general", isExpansionTerm: true, addedDocs: [1] };
    expect(findCheckbox(row).getAttribute("aria-checked")).toBe("true");
    expect(row.querySelector(`.${QueryExpansionCandidateRowClass.added}`)!.textContent).toBe("+1");
  });

  test("follows its selection", () => {
    const selected = new Signal(false);
    const row = setup({ selected });

    selected.value = true;
    expect(row.getAttribute("aria-selected")).toBe("true");
  });

  test("selects on click", () => {
    const select = vi.fn();
    const row = setup({ select });

    row.click();
    expect(select).toHaveBeenCalled();
  });

  test("toggles the expansion term from its box without selecting", () => {
    const toggleExpansionTerm = vi.fn();
    const select = vi.fn();
    const row = setup({ toggleExpansionTerm, select });

    findCheckbox(row).click();
    expect(toggleExpansionTerm).toHaveBeenCalled();
    expect(select).not.toHaveBeenCalled();
  });

  test("styles every class it sets", () => {
    expectClassesStyled(QueryExpansionCandidateRowClass, QUERY_EXPANSION_CANDIDATE_ROW_CSS);
  });
});
