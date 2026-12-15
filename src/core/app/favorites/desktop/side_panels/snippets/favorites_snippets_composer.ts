import { FavoritesAutocompleteDependencies, createFavoritesAutocomplete } from "@/core/app/favorites/desktop/autocomplete/favorites_autocomplete";
import { SnippetsPanel, SnippetsPanelProps } from "@/core/features/snippets/snippets_panel";
import { Confirmer } from "@/core/boundary/ports/confirmer/confirmer";
import { FAVORITES_SIDE_PANEL_DEFINITIONS } from "@/core/app/favorites/desktop/side_panels/favorites_side_panel_definitions";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { SnippetForm } from "@/core/features/snippets/snippet_form";
import { SnippetLibrary } from "@/core/features/snippets/snippet_library";
import { TextField } from "@/core/ui/components/desktop/text_field/text_field";
import { h } from "@/core/ui/h/h";

const SNIPPET_QUERY_MAX_LINE_COUNT = 6;

export interface FavoritesSnippetsDependencies {
  snippetLibrary: Pick<SnippetLibrary, "snippets" | "isNameTaken" | "save" | "remove" | "recordUse">;
  favoritesService: FavoritesAutocompleteDependencies["favoritesService"];
  tagCategoryLibrary: FavoritesAutocompleteDependencies["tagCategoryLibrary"];
  navigator: FavoritesAutocompleteDependencies["navigator"];
  favoritesWorkspace: Pick<FavoritesWorkspace, "searchInNewTab">;
  confirmer: Pick<Confirmer, "confirm">;
  initialDraftSnippet?: SnippetsPanelProps["initialDraftSnippet"];
}

export function composeFavoritesSnippets(dependencies: FavoritesSnippetsDependencies): HTMLElement {
  const { snippetLibrary, favoritesService, tagCategoryLibrary, navigator, favoritesWorkspace, confirmer, initialDraftSnippet } = dependencies;
  return h(SnippetsPanel, {
    title: FAVORITES_SIDE_PANEL_DEFINITIONS.snippets.label,
    initialDraftSnippet,
    snippets: snippetLibrary.snippets,
    isNameTaken: (name, previousName) => snippetLibrary.isNameTaken(name, previousName),
    save: (draftSnippet, previousName): void => {
      void snippetLibrary.save(draftSnippet, previousName);
    },
    remove: (snippetNames): void => {
      void snippetLibrary.remove(snippetNames);
    },
    confirm: message => confirmer.confirm(message),
    open: (snippet): void => {
      void snippetLibrary.recordUse(snippet.name);
      favoritesWorkspace.searchInNewTab(snippet.query);
    },
    createForm: ({ snippet, isNameTaken, save, cancel, remove }) => h(SnippetForm, {
      snippet, isNameTaken, save, cancel, remove,
      createQueryField: ({ label, value, onValueChange }) => {
        const { textAssist, activeDescendantElement, popupChild } = createFavoritesAutocomplete({ showsKeyHints: false }, {
          favoritesService, snippetLibrary, tagCategoryLibrary, navigator
        });
        return h(TextField, {
          label, value, maxLineCount: SNIPPET_QUERY_MAX_LINE_COUNT, onValueChange, textAssist, activeDescendantElement, popupChild
        });
      }
    })
  });
}
