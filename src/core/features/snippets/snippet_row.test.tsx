import { SnippetRow, SnippetRowClass, SnippetRowProps } from "@/core/features/snippets/snippet_row";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import SNIPPET_ROW_CSS from "@/core/features/snippets/snippet_row.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { createSnippet } from "@/testing/snippet";
import { expectClassesStyled } from "@/testing/css_utilities";

function setup(partialSnippetRowProps: Partial<SnippetRowProps> = {}): HTMLElement {
  return render(document, () => (
    <SnippetRow
      snippet={createSnippet({ name: "no ai", query: "-ai_generated" })}
      isSelecting={new Signal(false)}
      selected={new Signal(false)}
      open={vi.fn()}
      edit={vi.fn()}
      toggleSelected={vi.fn()}
      {...partialSnippetRowProps}
    />
  )).result;
}

function readNameButton(snippetRow: HTMLElement): HTMLButtonElement {
  return snippetRow.querySelector<HTMLButtonElement>(`.${SnippetRowClass.name}`)!;
}

function readCheckbox(snippetRow: HTMLElement): HTMLButtonElement {
  return snippetRow.querySelector<HTMLButtonElement>("[role=checkbox][aria-label=\"Select no ai\"]")!;
}

function readEditButton(snippetRow: HTMLElement): HTMLButtonElement {
  return snippetRow.querySelector<HTMLButtonElement>("button[aria-label=\"Edit no ai\"]")!;
}

function isShown(element: HTMLElement): boolean {
  return element.closest("[hidden]") === null;
}

describe("SnippetRow", () => {
  test("shows its snippet's name, with the query on hover", () => {
    const snippetRow = setup();

    expect([readNameButton(snippetRow).textContent, readNameButton(snippetRow).title]).toEqual(["no ai", "-ai_generated"]);
  });

  test("asks to open its snippet when its name is clicked", () => {
    const open = vi.fn();

    readNameButton(setup({ open })).click();
    expect(open).toHaveBeenCalledOnce();
  });

  test("asks to edit when its pencil is clicked", () => {
    const edit = vi.fn();

    readEditButton(setup({ edit })).click();
    expect(edit).toHaveBeenCalledOnce();
  });

  test("swaps its pencil for a checkbox while selecting", () => {
    const isSelecting = new Signal(false);
    const snippetRow = setup({ isSelecting });
    const initialShown = [isShown(readCheckbox(snippetRow)), isShown(readEditButton(snippetRow))];

    isSelecting.value = true;
    expect([initialShown, [isShown(readCheckbox(snippetRow)), isShown(readEditButton(snippetRow))]]).toEqual([[false, true], [true, false]]);
  });

  test("follows whether it is selected", () => {
    const selected = new Signal(false);
    const snippetRow = setup({ isSelecting: new Signal(true), selected });

    selected.value = true;
    expect(readCheckbox(snippetRow).getAttribute("aria-checked")).toBe("true");
  });

  test("asks to toggle its selection, instead of opening, when its name or checkbox is clicked while selecting", () => {
    const open = vi.fn();
    const toggleSelected = vi.fn();
    const snippetRow = setup({ isSelecting: new Signal(true), open, toggleSelected });

    readNameButton(snippetRow).click();
    readCheckbox(snippetRow).click();
    expect([toggleSelected.mock.calls.length, open.mock.calls.length]).toEqual([2, 0]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(SnippetRowClass, SNIPPET_ROW_CSS);
  });
});
