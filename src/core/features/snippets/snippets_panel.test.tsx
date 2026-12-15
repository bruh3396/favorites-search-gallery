import { SnippetForm, SnippetFormProps } from "@/core/features/snippets/snippet_form";
import { SnippetsPanel, SnippetsPanelClass, SnippetsPanelProps } from "@/core/features/snippets/snippets_panel";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { EmptyStateClass } from "@/core/ui/components/desktop/empty_state/empty_state";
import SNIPPETS_PANEL_CSS from "@/core/features/snippets/snippets_panel.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { Snippet } from "@/core/domain/snippet/snippet";
import { SnippetRowClass } from "@/core/features/snippets/snippet_row";
import { TextField } from "@/core/ui/components/desktop/text_field/text_field";
import { createSnippet } from "@/testing/snippet";
import { expectClassesStyled } from "@/testing/css_utilities";

function setup(snippets: Signal<readonly Snippet[]>, partialSnippetsPanelProps: Partial<SnippetsPanelProps> = {}): HTMLElement {
  return render(document, () => (
    <SnippetsPanel
      title="Snippets"
      snippets={snippets}
      isNameTaken={name => snippets.value.some(snippet => snippet.name === name)}
      save={vi.fn()}
      remove={vi.fn()}
      confirm={() => true}
      open={vi.fn()}
      createForm={createSnippetForm}
      {...partialSnippetsPanelProps}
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

function readShownNames(snippetsPanel: HTMLElement): string[] {
  return [...snippetsPanel.querySelectorAll<HTMLElement>(`.${SnippetRowClass.name}`)]
    .filter(name => name.closest("[hidden]") === null)
    .map(name => name.textContent);
}

function readShownEmptyStateMessages(snippetsPanel: HTMLElement): string[] {
  return [...snippetsPanel.querySelectorAll<HTMLElement>(`.${EmptyStateClass.message}`)]
    .filter(message => message.closest("[hidden]") === null)
    .map(message => message.textContent);
}

function readShownFormValues(snippetsPanel: HTMLElement, label: string): string[] {
  return [...snippetsPanel.querySelectorAll("label")]
    .filter(textField => textField.firstChild?.textContent === label && textField.closest("[hidden]") === null)
    .map(textField => textField.querySelector("input")!.value);
}

function readShownFormNames(snippetsPanel: HTMLElement): string[] {
  return readShownFormValues(snippetsPanel, "Name");
}

function readShownCheckboxLabels(snippetsPanel: HTMLElement): string[] {
  return [...snippetsPanel.querySelectorAll<HTMLElement>("[role=checkbox]")]
    .filter(checkbox => checkbox.closest("[hidden]") === null)
    .map(checkbox => checkbox.getAttribute("aria-label")!);
}

function readShownButtonLabels(snippetsPanel: HTMLElement, labelStart: string): string[] {
  return [...snippetsPanel.querySelectorAll<HTMLElement>("button[aria-label]")]
    .filter(button => button.closest("[hidden]") === null)
    .map(button => button.getAttribute("aria-label")!)
    .filter(label => label.startsWith(labelStart));
}

function readSelectedCount(snippetsPanel: HTMLElement): string {
  return [...snippetsPanel.querySelectorAll("span")].find(span => span.textContent.endsWith(" selected"))!.textContent;
}

function searchSnippets(snippetsPanel: HTMLElement, searchText: string): void {
  const input = snippetsPanel.querySelector<HTMLInputElement>("input[aria-label=\"Search Snippets\"]")!;

  input.value = searchText;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function clickButton(snippetsPanel: HTMLElement, label: string): void {
  [...snippetsPanel.querySelectorAll("button")]
    .find(button => (button.getAttribute("aria-label") === label || button.textContent === label) && button.closest("[hidden]") === null)!
    .click();
}

function typeName(snippetsPanel: HTMLElement, name: string): void {
  const input = [...snippetsPanel.querySelectorAll("label")].find(textField => textField.firstChild?.textContent === "Name")!.querySelector("input")!;

  input.value = name;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("SnippetsPanel", () => {
  test("lists its snippets' names", () => {
    expect(readShownNames(setup(createSnippets()))).toEqual(["fruits", "landscape hq", "no ai"]);
  });

  test("follows its snippets", () => {
    const snippets = createSnippets();
    const snippetsPanel = setup(snippets);

    snippets.value = [createSnippet({ name: "pets" })];
    expect(readShownNames(snippetsPanel)).toEqual(["pets"]);
  });

  test("says when there are no snippets yet", () => {
    const snippetsPanel = setup(new Signal<readonly Snippet[]>([]));

    expect(readShownEmptyStateMessages(snippetsPanel)).toEqual(["No snippets yet"]);
  });

  test("matches names holding every searched word, ignoring queries and case", () => {
    const snippetsPanel = setup(createSnippets());

    searchSnippets(snippetsPanel, "HQ land");
    const landscapeNames = readShownNames(snippetsPanel);

    searchSnippets(snippetsPanel, "apple");
    expect([landscapeNames, readShownNames(snippetsPanel)]).toEqual([["landscape hq"], []]);
  });

  test("names the search text when nothing matches", () => {
    const snippetsPanel = setup(createSnippets());
    const initialEmptyStateMessages = readShownEmptyStateMessages(snippetsPanel);

    searchSnippets(snippetsPanel, " nothing ");
    expect([initialEmptyStateMessages, readShownEmptyStateMessages(snippetsPanel)]).toEqual([[], ["No snippets match \"nothing\""]]);
  });

  test("opens a snippet when its name is clicked", () => {
    const open = vi.fn();
    const snippets = createSnippets();

    clickButton(setup(snippets, { open }), "no ai");
    expect(open).toHaveBeenCalledWith(snippets.value[2]);
  });

  test("opens a blank form for a new snippet, in place of the empty message", () => {
    const snippetsPanel = setup(new Signal<readonly Snippet[]>([]));

    clickButton(snippetsPanel, "New Snippet");
    expect([readShownFormNames(snippetsPanel), readShownEmptyStateMessages(snippetsPanel)]).toEqual([[""], []]);
  });

  test("saves a new snippet and closes its form", () => {
    const save = vi.fn();
    const snippetsPanel = setup(createSnippets(), { save });

    clickButton(snippetsPanel, "New Snippet");
    typeName(snippetsPanel, "pets");
    clickButton(snippetsPanel, "Save");
    expect([save.mock.calls, readShownFormNames(snippetsPanel)]).toEqual([[[{ name: "pets", query: "" }]], []]);
  });

  test("opens the new snippet form with its initial draft", () => {
    const snippetsPanel = setup(new Signal<readonly Snippet[]>([]), { initialDraftSnippet: { name: "", query: "( apple ~ pie )" } });

    expect([readShownFormValues(snippetsPanel, "Query"), readShownEmptyStateMessages(snippetsPanel)]).toEqual([["( apple ~ pie )"], []]);
  });

  test("opens a blank new snippet form once its initial draft is cancelled", () => {
    const snippetsPanel = setup(createSnippets(), { initialDraftSnippet: { name: "", query: "( apple ~ pie )" } });

    clickButton(snippetsPanel, "Cancel");
    clickButton(snippetsPanel, "New Snippet");
    expect(readShownFormValues(snippetsPanel, "Query")).toEqual([""]);
  });

  test("opens a snippet's form in place of its row", () => {
    const snippetsPanel = setup(createSnippets());

    clickButton(snippetsPanel, "Edit fruits");
    expect([readShownFormNames(snippetsPanel), readShownNames(snippetsPanel)]).toEqual([["fruits"], ["landscape hq", "no ai"]]);
  });

  test("keeps one form open at a time", () => {
    const snippetsPanel = setup(createSnippets());

    clickButton(snippetsPanel, "New Snippet");
    clickButton(snippetsPanel, "Edit fruits");
    const editingFormNames = readShownFormNames(snippetsPanel);

    clickButton(snippetsPanel, "New Snippet");
    expect([editingFormNames, readShownFormNames(snippetsPanel)]).toEqual([["fruits"], [""]]);
  });

  test("saves an edited snippet under its previous name and closes its form", () => {
    const save = vi.fn();
    const snippetsPanel = setup(createSnippets(), { save });

    clickButton(snippetsPanel, "Edit fruits");
    typeName(snippetsPanel, "produce");
    clickButton(snippetsPanel, "Save");
    expect([save.mock.calls, readShownFormNames(snippetsPanel)]).toEqual([[[{ name: "produce", query: "apple" }, "fruits"]], []]);
  });

  test("checks an edited name against every other snippet", () => {
    const isNameTaken = vi.fn(() => false);
    const snippetsPanel = setup(createSnippets(), { isNameTaken });

    clickButton(snippetsPanel, "Edit fruits");
    typeName(snippetsPanel, "no ai");
    expect(isNameTaken).toHaveBeenLastCalledWith("no ai", "fruits");
  });

  test("removes an edited snippet and closes its form", () => {
    const remove = vi.fn();
    const snippetsPanel = setup(createSnippets(), { remove });

    clickButton(snippetsPanel, "Edit fruits");
    clickButton(snippetsPanel, "Delete");
    expect([remove.mock.calls, readShownFormNames(snippetsPanel)]).toEqual([[[["fruits"]]], []]);
  });

  test("closes an open form and swaps the rows' pencils for checkboxes once selecting starts", () => {
    const snippetsPanel = setup(createSnippets());

    clickButton(snippetsPanel, "Edit fruits");
    clickButton(snippetsPanel, "Select Snippets");
    const shownCheckboxLabels = ["Select All", "Select fruits", "Select landscape hq", "Select no ai"];
    const shownEditLabels = readShownButtonLabels(snippetsPanel, "Edit ");

    expect([readShownFormNames(snippetsPanel), readShownCheckboxLabels(snippetsPanel), shownEditLabels]).toEqual([[], shownCheckboxLabels, []]);
  });

  test("toggles a snippet instead of opening it when its name is clicked while selecting", () => {
    const open = vi.fn();
    const snippetsPanel = setup(createSnippets(), { open });

    clickButton(snippetsPanel, "Select Snippets");
    clickButton(snippetsPanel, "no ai");
    expect([open.mock.calls, readSelectedCount(snippetsPanel)]).toEqual([[], "1 selected"]);
  });

  test("deletes the selected snippets once confirmed, then stops selecting", () => {
    const remove = vi.fn();
    const confirm = vi.fn(() => true);
    const snippetsPanel = setup(createSnippets(), { remove, confirm });

    clickButton(snippetsPanel, "Select Snippets");
    clickButton(snippetsPanel, "Select no ai");
    clickButton(snippetsPanel, "Select fruits");
    clickButton(snippetsPanel, "Delete");
    expect([confirm.mock.calls, remove.mock.calls, readShownCheckboxLabels(snippetsPanel)]).toEqual([[["Delete 2 snippets?"]], [[["fruits", "no ai"]]], []]);
  });

  test("keeps the selection when deleting the selected snippets is declined", () => {
    const remove = vi.fn();
    const snippetsPanel = setup(createSnippets(), { remove, confirm: () => false });

    clickButton(snippetsPanel, "Select Snippets");
    clickButton(snippetsPanel, "Select fruits");
    clickButton(snippetsPanel, "Delete");
    expect([remove.mock.calls, readSelectedCount(snippetsPanel)]).toEqual([[], "1 selected"]);
  });

  test("selects all and deletes only the selected snippets the search matches", () => {
    const remove = vi.fn();
    const snippetsPanel = setup(createSnippets(), { remove });

    clickButton(snippetsPanel, "Select Snippets");
    searchSnippets(snippetsPanel, "no");
    clickButton(snippetsPanel, "Select All");
    clickButton(snippetsPanel, "Delete");
    expect(remove.mock.calls).toEqual([[["no ai"]]]);
  });

  test("stops selecting and forgets the selection on Cancel", () => {
    const snippetsPanel = setup(createSnippets());

    clickButton(snippetsPanel, "Select Snippets");
    clickButton(snippetsPanel, "Select fruits");
    clickButton(snippetsPanel, "Cancel");
    const stoppedCheckboxLabels = readShownCheckboxLabels(snippetsPanel);

    clickButton(snippetsPanel, "Select Snippets");
    expect([stoppedCheckboxLabels, readSelectedCount(snippetsPanel)]).toEqual([[], "0 selected"]);
  });

  test("stops selecting on Escape", () => {
    const snippetsPanel = setup(createSnippets());

    clickButton(snippetsPanel, "Select Snippets");
    const escapeEvent = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });

    snippetsPanel.querySelector(`.${SnippetsPanelClass.body} button`)!.dispatchEvent(escapeEvent);
    expect(readShownCheckboxLabels(snippetsPanel)).toEqual([]);
  });

  test("closes a form on Cancel", () => {
    const snippetsPanel = setup(createSnippets());

    clickButton(snippetsPanel, "Edit fruits");
    clickButton(snippetsPanel, "Cancel");
    expect([readShownFormNames(snippetsPanel), readShownNames(snippetsPanel)]).toEqual([[], ["fruits", "landscape hq", "no ai"]]);
  });

  test("keeps the edited snippet's form open while a search hides its row", () => {
    const snippetsPanel = setup(createSnippets());

    clickButton(snippetsPanel, "Edit fruits");
    searchSnippets(snippetsPanel, "no");
    expect([readShownFormNames(snippetsPanel), readShownNames(snippetsPanel)]).toEqual([["fruits"], ["no ai"]]);
  });

  test("stops following its snippets once disposed", () => {
    const snippets = createSnippets();
    const { result: snippetsPanel, dispose } = render(document, () => (
      <SnippetsPanel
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

    clickButton(snippetsPanel, "New Snippet");
    dispose();
    snippets.value = [];
    expect(readShownNames(snippetsPanel)).toEqual(["fruits", "landscape hq", "no ai"]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(SnippetsPanelClass, SNIPPETS_PANEL_CSS);
  });
});
