import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { Scoped, captureScope, onCleanup } from "@/core/utils/reactive/scope";
import { containsEverySearchWord, splitSearchWords } from "@/core/utils/string/string_utilities";
import { Chip } from "@/core/ui/components/chip/chip";
import { EmptyState } from "@/core/ui/components/empty_state/empty_state";
import { MultipleSelection } from "@/core/features/snippets/multiple_selection";
import { SearchField } from "@/core/ui/components/search_field/search_field";
import { SelectionBar } from "@/core/features/snippets/selection_bar";
import { Snippet } from "@/core/domain/snippet/snippet";
import { SnippetFormProps } from "@/core/features/snippets/snippet_form";
import { SnippetRow } from "@/core/features/snippets/snippet_row";
import { ViewPane } from "@/core/ui/components/view_pane/view_pane";
import { h } from "@/core/ui/h/h";

export const SnippetsPaneClass = {
  body: "fsg-SnippetsPane-body",
  newSnippet: "fsg-SnippetsPane-newSnippet",
  list: "fsg-SnippetsPane-list"
} as const;

export interface SnippetsPaneProps {
  title: string;
  snippets: Readable<readonly Snippet[]>;
  isNameTaken: (name: string, previousName?: string) => boolean;
  save: (draftSnippet: Pick<Snippet, "name" | "query">, previousName?: string) => void;
  remove: (snippetNames: readonly string[]) => void;
  confirm: (message: string) => boolean;
  open: (snippet: Snippet) => void;
  createForm: (snippetFormProps: Omit<SnippetFormProps, "createQueryField">) => HTMLElement;
}

export function SnippetsPane({ title, snippets, isNameTaken, save, remove, confirm, open, createForm }: SnippetsPaneProps): HTMLElement {
  const searchText = new Signal("");
  const searchWords = computed(() => splitSearchWords(searchText.value));
  const isSearching = computed(() => searchWords.value.length > 0);
  const editedSnippetName = new Signal<string | null>(null);
  const isCreatingSnippet = new Signal(false);
  const isSelecting = new Signal(false);
  const isSnippetMatched = (snippet: Snippet): boolean => containsEverySearchWord(snippet.name, searchWords.value);
  const matchedSnippets = computed(() => snippets.value.filter(isSnippetMatched));
  const multipleSelection = new MultipleSelection<Snippet>({ items: matchedSnippets, getKey: (snippet): string => snippet.name });
  const closeForm = (): void => {
    editedSnippetName.value = null;
    isCreatingSnippet.value = false;
  };
  const startSelecting = (): void => {
    closeForm();
    isSelecting.value = true;
  };
  const stopSelecting = (): void => {
    isSelecting.value = false;
    multipleSelection.clear();
  };
  const removeSelectedSnippets = (): void => {
    const snippetNames = multipleSelection.selectedItems.peek().map(snippet => snippet.name);

    if (snippetNames.length === 0 || !confirm(`Delete ${snippetNames.length} ${snippetNames.length === 1 ? "snippet" : "snippets"}?`)) {
      return;
    }
    stopSelecting();
    remove(snippetNames);
  };
  const renderSnippet = (snippet: Snippet, currentEditedSnippetName: string | null): HTMLElement => {
    if (snippet.name === currentEditedSnippetName) {
      return createForm({
        snippet,
        isNameTaken: name => isNameTaken(name, snippet.name),
        save: (draftSnippet): void => {
          closeForm();
          save(draftSnippet, snippet.name);
        },
        cancel: closeForm,
        remove: (name): void => {
          closeForm();
          remove([name]);
        }
      });
    }
    return (
      <div hidden={computed(() => !isSnippetMatched(snippet))}>
        <SnippetRow
          snippet={snippet}
          isSelecting={isSelecting}
          selected={computed(() => multipleSelection.isSelected(snippet))}
          open={() => open(snippet)}
          edit={() => {
            isCreatingSnippet.value = false;
            editedSnippetName.value = snippet.name;
          }}
          toggleSelected={() => multipleSelection.toggle(snippet)}
        />
      </div>
    );
  };
  const renderNewSnippetForm = (): HTMLElement => createForm({
    isNameTaken: name => isNameTaken(name),
    save: (draftSnippet): void => {
      closeForm();
      save(draftSnippet);
    },
    cancel: closeForm
  });
  const newSnippetSlot = <div className={SnippetsPaneClass.newSnippet} /> as HTMLElement;
  const list = <div className={SnippetsPaneClass.list} /> as HTMLElement;
  const createChildScope = captureScope();
  let shownNewSnippetForm: Scoped<HTMLElement[]> | undefined;
  let shownSnippets: Scoped<HTMLElement[]> | undefined;

  effect(() => {
    const isCreating = isCreatingSnippet.value;

    shownNewSnippetForm?.dispose();
    shownNewSnippetForm = createChildScope(() => (isCreating ? [renderNewSnippetForm()] : []));
    newSnippetSlot.replaceChildren(...shownNewSnippetForm.result);
  });
  effect(() => {
    const currentSnippets = snippets.value;
    const currentEditedSnippetName = editedSnippetName.value;

    shownSnippets?.dispose();
    shownSnippets = createChildScope(() => currentSnippets.map(snippet => renderSnippet(snippet, currentEditedSnippetName)));
    list.replaceChildren(...shownSnippets.result);
  });
  onCleanup(() => {
    shownNewSnippetForm?.dispose();
    shownSnippets?.dispose();
  });
  return (
    <ViewPane
      title={title}
      actions={[
        {
          label: "New Snippet",
          icon: "add",
          disabled: isSelecting,
          onClick: (): void => {
            editedSnippetName.value = null;
            isCreatingSnippet.value = true;
          }
        },
        {
          label: "Select Snippets",
          icon: "squareCheckBig",
          disabled: computed(() => isSelecting.value || snippets.value.length === 0),
          onClick: startSelecting
        }
      ]}
      searchChild={
        <SearchField
          label="Search Snippets"
          value={searchText}
          onValueChange={value => {
            searchText.value = value;
          }}
        />
      }
      subheaderChild={
        <div hidden={computed(() => !isSelecting.value)}>
          <SelectionBar
            selectedCount={computed(() => multipleSelection.selectedItems.value.length)}
            allSelected={multipleSelection.allSelected}
            partlySelected={multipleSelection.partlySelected}
            onAllSelectedChange={allSelected => multipleSelection.setAllSelected(allSelected)}
            cancel={stopSelecting}
            actionsChild={
              <Chip
                label="Delete"
                highlighted={new Signal(true)}
                disabled={computed(() => multipleSelection.selectedItems.value.length === 0)}
                onClick={removeSelectedSnippets}
              />
            }
          />
        </div>
      }
    >
      <div
        className={SnippetsPaneClass.body}
        onKeydown={event => {
          if (!event.defaultPrevented && event.key === "Escape" && isSelecting.peek()) {
            event.preventDefault();
            stopSelecting();
          }
        }}
      >
        {newSnippetSlot}
        <div hidden={computed(() => snippets.value.length === 0)}>
          {list}
        </div>
        <div hidden={computed(() => snippets.value.length > 0 || isCreatingSnippet.value)}>
          <EmptyState message={new Signal("No snippets yet")} />
        </div>
        <div hidden={computed(() => !isSearching.value || snippets.value.length === 0 || snippets.value.some(isSnippetMatched))}>
          <EmptyState message={computed(() => `No snippets match "${searchText.value.trim()}"`)} />
        </div>
      </div>
    </ViewPane>
  );
}
