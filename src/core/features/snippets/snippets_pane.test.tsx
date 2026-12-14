import { SnippetForm, SnippetFormProps } from "@/core/features/snippets/snippet_form";
import { SnippetsPane, SnippetsPaneClass, SnippetsPaneProps } from "@/core/features/snippets/snippets_pane";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { EmptyStateClass } from "@/core/ui/components/desktop/empty_state/empty_state";
import SNIPPETS_PANE_CSS from "@/core/features/snippets/snippets_pane.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { Snippet } from "@/core/domain/snippet/snippet";
import { SnippetRowClass } from "@/core/features/snippets/snippet_row";
import { TextField } from "@/core/ui/components/desktop/text_field/text_field";
import { createSnippet } from "@/testing/snippet";
import { expectClassesStyled } from "@/testing/css_utilities";

function setup(snippets: Signal<readonly Snippet[]>, partialSnippetsPaneProps: Partial<SnippetsPaneProps> = {}): HTMLElement {
  return render(document, () => (
    <SnippetsPane
      title="Snippets"
      snippets={snippets}
      isNameTaken={name => snippets.value.some(snippet => snippet.name === name)}
      save={vi.fn()}
      remove={vi.fn()}
      confirm={() => true}
      open={vi.fn()}
      createForm={createSnippetForm}
      {...partialSnippetsPaneProps}
    />
  )).result;
}

function createSnippetForm(props: Omit<SnippetFormProps, "createQueryField">): HTMLElement {
  return <SnippetForm {...props} createQueryField={textFieldProps => <TextField {...textFieldProps} />} /> as HTMLElement;
}

function createSnippets():Signal<readonly Snippet[]> {
  return new Signal<readonly Snippet[]>([
    createSnippet({ name: "fruits", query: "apple" }),
    createSnippet({ name: "landscape hq", query: "landscape highres" }),
    createSnippet({ name: "no ai", query: "-ai_generated" })
  ]);
}

function readShownNames(snippetsPane: HTMLElement): string[] {
  return [...snippetsPane.querySelectorAll<HTMLElement>(`.${SnippetRowClass.name}`)]
    .filter(name => name.closest("[hidden]") === null)
    .map(name => name.textContent);
}

function readShownEmptyStateMessages(snippetsPane: HTMLElement): string[] {
  return [...snippetsPane.querySelectorAll<HTMLElement>(`.${EmptyStateClass.message}`)]
    .filter(message => message.closest("[hidden]") === null)
    .map(message => message.textContent);
}

function readShownFormValues(snippetsPane: HTMLElement, label: string): string[] {
  return [...snippetsPane.querySelectorAll("label")]
    .filter(textField => textField.firstChild?.textContent === label && textField.closest("[hidden]") === null)
    .map(textField => textField.querySelector("input")!.value);
}

function readShownFormNames(snippetsPane: HTMLElement): string[] {
  return readShownFormValues(snippetsPane, "Name");
}

function readShownCheckboxLabels(snippetsPane: HTMLElement): string[] {
  return [...snippetsPane.querySelectorAll<HTMLElement>("[role=checkbox]")]
    .filter(checkbox => checkbox.closest("[hidden]") === null)
    .map(checkbox => checkbox.getAttribute("aria-label")!);
}

function readShownButtonLabels(snippetsPane: HTMLElement, labelStart: string): string[] {
  return [...snippetsPane.querySelectorAll<HTMLElement>("button[aria-label]")]
    .filter(button => button.closest("[hidden]") === null)
    .map(button => button.getAttribute("aria-label")!)
    .filter(label => label.startsWith(labelStart));
}

function readSelectedCount(snippetsPane: HTMLElement): string {
  return [...snippetsPane.querySelectorAll("span")].find(span => span.textContent.endsWith(" selected"))!.textContent;
}

function searchSnippets(snippetsPane: HTMLElement, searchText: string): void {
  const input = snippetsPane.querySelector<HTMLInputElement>("input[aria-label=\"Search Snippets\"]")!;

  input.value = searchText;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function clickButton(snippetsPane: HTMLElement, label: string): void {
  [...snippetsPane.querySelectorAll("button")]
    .find(button => (button.getAttribute("aria-label") === label || button.textContent === label) && button.closest("[hidden]") === null)!
    .click();
}

function typeName(snippetsPane: HTMLElement, name: string): void {
  const input = [...snippetsPane.querySelectorAll("label")].find(textField => textField.firstChild?.textContent === "Name")!.querySelector("input")!;

  input.value = name;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("SnippetsPane", () => {
  test("lists its snippets' names", () => {
    expect(readShownNames(setup(createSnippets()))).toEqual(["fruits", "landscape hq", "no ai"]);
  });

  test("follows its snippets", () => {
    const snippets = createSnippets();
    const snippetsPane = setup(snippets);

    snippets.value = [createSnippet({ name: "pets" })];
    expect(readShownNames(snippetsPane)).toEqual(["pets"]);
  });

  test("says when there are no snippets yet", () => {
    const snippetsPane = setup(new Signal<readonly Snippet[]>([]));

    expect(readShownEmptyStateMessages(snippetsPane)).toEqual(["No snippets yet"]);
  });

  test("matches names holding every searched word, ignoring queries and case", () => {
    const snippetsPane = setup(createSnippets());

    searchSnippets(snippetsPane, "HQ land");
    const landscapeNames = readShownNames(snippetsPane);

    searchSnippets(snippetsPane, "apple");
    expect([landscapeNames, readShownNames(snippetsPane)]).toEqual([["landscape hq"], []]);
  });

  test("names the search text when nothing matches", () => {
    const snippetsPane = setup(createSnippets());
    const initialEmptyStateMessages = readShownEmptyStateMessages(snippetsPane);

    searchSnippets(snippetsPane, " nothing ");
    expect([initialEmptyStateMessages, readShownEmptyStateMessages(snippetsPane)]).toEqual([[], ["No snippets match \"nothing\""]]);
  });

  test("opens a snippet when its name is clicked", () => {
    const open = vi.fn();
    const snippets = createSnippets();

    clickButton(setup(snippets, { open }), "no ai");
    expect(open).toHaveBeenCalledWith(snippets.value[2]);
  });

  test("opens a blank form for a new snippet, in place of the empty message", () => {
    const snippetsPane = setup(new Signal<readonly Snippet[]>([]));

    clickButton(snippetsPane, "New Snippet");
    expect([readShownFormNames(snippetsPane), readShownEmptyStateMessages(snippetsPane)]).toEqual([[""], []]);
  });

  test("saves a new snippet and closes its form", () => {
    const save = vi.fn();
    const snippetsPane = setup(createSnippets(), { save });

    clickButton(snippetsPane, "New Snippet");
    typeName(snippetsPane, "pets");
    clickButton(snippetsPane, "Save");
    expect([save.mock.calls, readShownFormNames(snippetsPane)]).toEqual([[[{ name: "pets", query: "" }]], []]);
  });

  test("opens the new snippet form with its initial draft", () => {
    const snippetsPane = setup(new Signal<readonly Snippet[]>([]), { initialDraftSnippet: { name: "", query: "( apple ~ pie )" } });

    expect([readShownFormValues(snippetsPane, "Query"), readShownEmptyStateMessages(snippetsPane)]).toEqual([["( apple ~ pie )"], []]);
  });

  test("opens a blank new snippet form once its initial draft is cancelled", () => {
    const snippetsPane = setup(createSnippets(), { initialDraftSnippet: { name: "", query: "( apple ~ pie )" } });

    clickButton(snippetsPane, "Cancel");
    clickButton(snippetsPane, "New Snippet");
    expect(readShownFormValues(snippetsPane, "Query")).toEqual([""]);
  });

  test("opens a snippet's form in place of its row", () => {
    const snippetsPane = setup(createSnippets());

    clickButton(snippetsPane, "Edit fruits");
    expect([readShownFormNames(snippetsPane), readShownNames(snippetsPane)]).toEqual([["fruits"], ["landscape hq", "no ai"]]);
  });

  test("keeps one form open at a time", () => {
    const snippetsPane = setup(createSnippets());

    clickButton(snippetsPane, "New Snippet");
    clickButton(snippetsPane, "Edit fruits");
    const editingFormNames = readShownFormNames(snippetsPane);

    clickButton(snippetsPane, "New Snippet");
    expect([editingFormNames, readShownFormNames(snippetsPane)]).toEqual([["fruits"], [""]]);
  });

  test("saves an edited snippet under its previous name and closes its form", () => {
    const save = vi.fn();
    const snippetsPane = setup(createSnippets(), { save });

    clickButton(snippetsPane, "Edit fruits");
    typeName(snippetsPane, "produce");
    clickButton(snippetsPane, "Save");
    expect([save.mock.calls, readShownFormNames(snippetsPane)]).toEqual([[[{ name: "produce", query: "apple" }, "fruits"]], []]);
  });

  test("checks an edited name against every other snippet", () => {
    const isNameTaken = vi.fn(() => false);
    const snippetsPane = setup(createSnippets(), { isNameTaken });

    clickButton(snippetsPane, "Edit fruits");
    typeName(snippetsPane, "no ai");
    expect(isNameTaken).toHaveBeenLastCalledWith("no ai", "fruits");
  });

  test("removes an edited snippet and closes its form", () => {
    const remove = vi.fn();
    const snippetsPane = setup(createSnippets(), { remove });

    clickButton(snippetsPane, "Edit fruits");
    clickButton(snippetsPane, "Delete");
    expect([remove.mock.calls, readShownFormNames(snippetsPane)]).toEqual([[[["fruits"]]], []]);
  });

  test("closes an open form and swaps the rows' pencils for checkboxes once selecting starts", () => {
    const snippetsPane = setup(createSnippets());

    clickButton(snippetsPane, "Edit fruits");
    clickButton(snippetsPane, "Select Snippets");
    const shownCheckboxLabels = ["Select All", "Select fruits", "Select landscape hq", "Select no ai"];
    const shownEditLabels = readShownButtonLabels(snippetsPane, "Edit ");

    expect([readShownFormNames(snippetsPane), readShownCheckboxLabels(snippetsPane), shownEditLabels]).toEqual([[], shownCheckboxLabels, []]);
  });

  test("toggles a snippet instead of opening it when its name is clicked while selecting", () => {
    const open = vi.fn();
    const snippetsPane = setup(createSnippets(), { open });

    clickButton(snippetsPane, "Select Snippets");
    clickButton(snippetsPane, "no ai");
    expect([open.mock.calls, readSelectedCount(snippetsPane)]).toEqual([[], "1 selected"]);
  });

  test("deletes the selected snippets once confirmed, then stops selecting", () => {
    const remove = vi.fn();
    const confirm = vi.fn(() => true);
    const snippetsPane = setup(createSnippets(), { remove, confirm });

    clickButton(snippetsPane, "Select Snippets");
    clickButton(snippetsPane, "Select no ai");
    clickButton(snippetsPane, "Select fruits");
    clickButton(snippetsPane, "Delete");
    expect([confirm.mock.calls, remove.mock.calls, readShownCheckboxLabels(snippetsPane)]).toEqual([[["Delete 2 snippets?"]], [[["fruits", "no ai"]]], []]);
  });

  test("keeps the selection when deleting the selected snippets is declined", () => {
    const remove = vi.fn();
    const snippetsPane = setup(createSnippets(), { remove, confirm: () => false });

    clickButton(snippetsPane, "Select Snippets");
    clickButton(snippetsPane, "Select fruits");
    clickButton(snippetsPane, "Delete");
    expect([remove.mock.calls, readSelectedCount(snippetsPane)]).toEqual([[], "1 selected"]);
  });

  test("selects all and deletes only the selected snippets the search matches", () => {
    const remove = vi.fn();
    const snippetsPane = setup(createSnippets(), { remove });

    clickButton(snippetsPane, "Select Snippets");
    searchSnippets(snippetsPane, "no");
    clickButton(snippetsPane, "Select All");
    clickButton(snippetsPane, "Delete");
    expect(remove.mock.calls).toEqual([[["no ai"]]]);
  });

  test("stops selecting and forgets the selection on Cancel", () => {
    const snippetsPane = setup(createSnippets());

    clickButton(snippetsPane, "Select Snippets");
    clickButton(snippetsPane, "Select fruits");
    clickButton(snippetsPane, "Cancel");
    const stoppedCheckboxLabels = readShownCheckboxLabels(snippetsPane);

    clickButton(snippetsPane, "Select Snippets");
    expect([stoppedCheckboxLabels, readSelectedCount(snippetsPane)]).toEqual([[], "0 selected"]);
  });

  test("stops selecting on Escape", () => {
    const snippetsPane = setup(createSnippets());

    clickButton(snippetsPane, "Select Snippets");
    const escapeEvent = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });

    snippetsPane.querySelector(`.${SnippetsPaneClass.body} button`)!.dispatchEvent(escapeEvent);
    expect(readShownCheckboxLabels(snippetsPane)).toEqual([]);
  });

  test("closes a form on Cancel", () => {
    const snippetsPane = setup(createSnippets());

    clickButton(snippetsPane, "Edit fruits");
    clickButton(snippetsPane, "Cancel");
    expect([readShownFormNames(snippetsPane), readShownNames(snippetsPane)]).toEqual([[], ["fruits", "landscape hq", "no ai"]]);
  });

  test("keeps the edited snippet's form open while a search hides its row", () => {
    const snippetsPane = setup(createSnippets());

    clickButton(snippetsPane, "Edit fruits");
    searchSnippets(snippetsPane, "no");
    expect([readShownFormNames(snippetsPane), readShownNames(snippetsPane)]).toEqual([["fruits"], ["no ai"]]);
  });

  test("stops following its snippets once disposed", () => {
    const snippets = createSnippets();
    const { result: snippetsPane, dispose } = render(document, () => (
      <SnippetsPane
        title="Snippets"
        snippets={snippets}
        isNameTaken={() => false}
        save={vi.fn()}
        remove={vi.fn()}
        confirm={() => true}
        open={vi.fn()}
        createForm={createSnippetForm}
      />
    ));

    clickButton(snippetsPane, "New Snippet");
    dispose();
    snippets.value = [];
    expect(readShownNames(snippetsPane)).toEqual(["fruits", "landscape hq", "no ai"]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(SnippetsPaneClass, SNIPPETS_PANE_CSS);
  });
});
