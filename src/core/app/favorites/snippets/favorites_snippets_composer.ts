import { FavoritesAutocompleteDependencies, createFavoritesAutocomplete } from "@/core/app/favorites/autocomplete/favorites_autocomplete";
import { FAVORITES_TOOL_DEFINITIONS } from "@/core/app/favorites/favorites_tool";
import { FavoritesWorkspace } from "@/core/features/favorites/workspace/favorites_workspace";
import { SnippetForm } from "@/core/features/snippets/snippet_form";
import { SnippetLibrary } from "@/core/features/snippets/snippet_library";
import { SnippetsPane } from "@/core/features/snippets/snippets_pane";
import { TextField } from "@/core/ui/components/text_field/text_field";
import { h } from "@/core/ui/h/h";

const SNIPPET_QUERY_MAX_LINE_COUNT = 6;

export interface FavoritesSnippetsDependencies {
  snippetLibrary: Pick<SnippetLibrary, "snippets" | "isNameTaken" | "save" | "remove" | "recordUse">;
  favoritesService: FavoritesAutocompleteDependencies["favoritesService"];
  tagCategoryResolver: FavoritesAutocompleteDependencies["tagCategoryResolver"];
  navigator: FavoritesAutocompleteDependencies["navigator"];
  favoritesWorkspace: Pick<FavoritesWorkspace, "searchInNewTab">;
}

export function composeFavoritesSnippets(dependencies: FavoritesSnippetsDependencies): HTMLElement {
  const { snippetLibrary, favoritesService, tagCategoryResolver, navigator, favoritesWorkspace } = dependencies;
  return h(SnippetsPane, {
    title: FAVORITES_TOOL_DEFINITIONS.snippets.label,
    snippets: snippetLibrary.snippets,
    isNameTaken: (name, previousName) => snippetLibrary.isNameTaken(name, previousName),
    save: (draftSnippet, previousName): void => {
      void snippetLibrary.save(draftSnippet, previousName);
    },
    remove: (name): void => {
      void snippetLibrary.remove(name);
    },
    open: (snippet): void => {
      void snippetLibrary.recordUse(snippet.name);
      favoritesWorkspace.searchInNewTab(snippet.query);
    },
    createForm: ({ snippet, isNameTaken, save, cancel, remove }) => h(SnippetForm, {
      snippet, isNameTaken, save, cancel, remove,
      createQueryField: ({ label, value, onValueChange }) => {
        const { textAssist, activeDescendantElement, popupChild } = createFavoritesAutocomplete({
          favoritesService, snippetLibrary, tagCategoryResolver, navigator
        });
        return h(TextField, {
          label, value, maxLineCount: SNIPPET_QUERY_MAX_LINE_COUNT, onValueChange, textAssist, activeDescendantElement, popupChild
        });
      }
    })
  });
}
