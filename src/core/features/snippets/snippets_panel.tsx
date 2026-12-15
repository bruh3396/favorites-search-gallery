import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { Scoped, captureScope, onCleanup } from "@/core/utils/reactive/scope";
import { containsEverySearchWord, describeCount, splitSearchWords } from "@/core/utils/string/string_utilities";
import { Chip } from "@/core/ui/components/desktop/chip/chip";
import { EmptyState } from "@/core/ui/components/desktop/empty_state/empty_state";
import { MultipleSelection } from "@/core/features/snippets/multiple_selection";
import { SearchField } from "@/core/ui/components/desktop/search_field/search_field";
import { SelectionBar } from "@/core/features/snippets/selection_bar";
import { SidePanel } from "@/core/ui/components/desktop/side_panel/side_panel";
import { SidePanelContent } from "@/core/ui/components/desktop/side_panel/side_panel_content";
import { Snippet } from "@/core/domain/snippet/snippet";
import { SnippetFormProps } from "@/core/features/snippets/snippet_form";
import { SnippetRow } from "@/core/features/snippets/snippet_row";
import { ToggledView } from "@/core/ui/components/shared/toggled_view/toggled_view";
import { h } from "@/core/ui/h/h";

export const SnippetsPanelClass = {
  body: "fsg-SnippetsPanel-body",
  newSnippet: "fsg-SnippetsPanel-newSnippet",
  list: "fsg-SnippetsPanel-list"
} as const;

export interface SnippetsPanelProps {
  title: string;
  snippets: Readable<readonly Snippet[]>;
  isNameTaken: (name: string, previousName?: string) => boolean;
  save: (draftSnippet: Pick<Snippet, "name" | "query">, previousName?: string) => void;
  remove: (snippetNames: readonly string[]) => void;
  confirm: (message: string) => boolean;
  open: (snippet: Snippet) => void;
  createForm: (snippetFormProps: Omit<SnippetFormProps, "createQueryField">) => HTMLElement;
  initialDraftSnippet?: Pick<Snippet, "name" | "query">;
}

export function SnippetsPanel({ title, snippets, isNameTaken, save, remove, confirm, open, createForm, initialDraftSnippet }: SnippetsPanelProps): HTMLElement {
  const searchText = new Signal("");
  const searchWords = computed(() => splitSearchWords(searchText.value));
  const isSearching = computed(() => searchWords.value.length > 0);
  const editedSnippetName = new Signal<string | null>(null);
  const pendingDraftSnippet = new Signal(initialDraftSnippet);
  const isCreatingSnippet = new Signal(initialDraftSnippet !== undefined);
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

    if (snippetNames.length === 0 || !confirm(`Delete ${describeCount(snippetNames.length, { one: "snippet", other: "snippets" })}?`)) {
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
    snippet: pendingDraftSnippet.peek(),
    isNameTaken: name => isNameTaken(name),
    save: (draftSnippet): void => {
      closeForm();
      save(draftSnippet);
    },
    cancel: closeForm
  });
  const isEmpty = computed(() => snippets.value.length === 0 && !isCreatingSnippet.value);
  const list = <div className={SnippetsPanelClass.list} /> as HTMLElement;
  const createSnippetsScope = captureScope();
  let shownSnippets: Scoped<HTMLElement[]> | undefined;

  effect(() => {
    const currentSnippets = snippets.value;
    const currentEditedSnippetName = editedSnippetName.value;

    shownSnippets?.dispose();
    shownSnippets = createSnippetsScope(() => currentSnippets.map(snippet => renderSnippet(snippet, currentEditedSnippetName)));
    list.replaceChildren(...shownSnippets.result);
  });
  onCleanup(() => shownSnippets?.dispose());
  return (
    <SidePanel
      title={title}
      actions={[
        {
          label: "New Snippet",
          icon: "add",
          disabled: isSelecting,
          onClick: (): void => {
            pendingDraftSnippet.value = undefined;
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
    >
      <div hidden={isEmpty}>
        <SidePanelContent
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
            className={SnippetsPanelClass.body}
            onKeydown={event => {
              if (!event.defaultPrevented && event.key === "Escape" && isSelecting.peek()) {
                event.preventDefault();
                stopSelecting();
              }
            }}
          >
            <ToggledView
              when={isCreatingSnippet}
              render={() => <div className={SnippetsPanelClass.newSnippet}>{renderNewSnippetForm()}</div>}
            />
            {list}
            <div hidden={computed(() => !isSearching.value || snippets.value.length === 0 || snippets.value.some(isSnippetMatched))}>
              <EmptyState message={computed(() => `No snippets match "${searchText.value.trim()}"`)} />
            </div>
          </div>
        </SidePanelContent>
      </div>
      <div hidden={computed(() => !isEmpty.value)}>
        <EmptyState message={new Signal("No snippets yet")} />
      </div>
    </SidePanel>
  );
}
