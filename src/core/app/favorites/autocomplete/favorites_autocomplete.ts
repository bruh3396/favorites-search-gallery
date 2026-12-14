import { Autocomplete, DEFAULT_AUTOCOMPLETE_CONFIGURATION } from "@/core/features/autocomplete/autocomplete";
import { Child, h } from "@/core/ui/h/h";
import { DEFAULT_SNIPPET_SUGGESTER_CONFIGURATION, SnippetSuggester } from "@/core/app/shared/snippet_suggester";
import { DEFAULT_TAG_SUGGESTER_CONFIGURATION, TagSuggester } from "@/core/features/autocomplete/tag_suggester";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { HELP_LINKS } from "@/core/app/shared/help_links";
import { KeyHintList } from "@/core/ui/components/desktop/key_hint_list/key_hint_list";
import { MetatagSuggester } from "@/core/features/autocomplete/metatag_suggester";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { SnippetLibrary } from "@/core/features/snippets/snippet_library";
import { SuggestionList } from "@/core/ui/components/shared/suggestion_list/suggestion_list";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { TextAssist } from "@/core/ui/components/shared/text_assist/text_assist";

const KEY_HINTS = [{ key: "Tab", label: "Accept" }, { key: "Shift+Tab", label: "Accept as Wildcard" }];

export interface FavoritesAutocompleteConfiguration {
  readonly showsKeyHints: boolean;
}

export interface FavoritesAutocompleteDependencies {
  favoritesService: Pick<FavoritesService, "getTagsStartingWith" | "countFavoritesWithTag">;
  snippetLibrary?: Pick<SnippetLibrary, "snippets" | "recordUse">;
  tagCategoryLibrary: Pick<TagCategoryLibrary, "get">;
  navigator: Pick<Navigator, "open">;
}

export interface FavoritesAutocomplete {
  readonly textAssist: TextAssist;
  readonly activeDescendantElement: Readable<HTMLElement | null>;
  readonly popupChild: Child;
}

export function createFavoritesAutocomplete(
  configuration: FavoritesAutocompleteConfiguration,
  dependencies: FavoritesAutocompleteDependencies
): FavoritesAutocomplete {
  const { favoritesService, snippetLibrary, tagCategoryLibrary, navigator } = dependencies;
  const autocomplete = new Autocomplete(DEFAULT_AUTOCOMPLETE_CONFIGURATION, {
    suggesters: [
      ...snippetLibrary === undefined ? [] : [new SnippetSuggester(DEFAULT_SNIPPET_SUGGESTER_CONFIGURATION, { snippetLibrary })],
      new MetatagSuggester(),
      new TagSuggester(DEFAULT_TAG_SUGGESTER_CONFIGURATION, {
        getTagsStartingWith: favoritesService.getTagsStartingWith,
        countPostsWithTag: favoritesService.countFavoritesWithTag,
        getTagCategory: (tagName): TagCategory | undefined => tagCategoryLibrary.get(tagName)
      })
    ]
  });
  const activeDescendantElement = new Signal<HTMLElement | null>(null);
  return {
    textAssist: autocomplete,
    activeDescendantElement,
    popupChild: h("div", { hidden: computed(() => autocomplete.suggestions.value.length === 0) }, h(SuggestionList, {
      suggestions: autocomplete.suggestions,
      highlightedIndex: autocomplete.highlightedIndex,
      footerLink: { label: HELP_LINKS.searchSyntax.label, onChoose: () => navigator.open(HELP_LINKS.searchSyntax.url) },
      footerChild: configuration.showsKeyHints ? h(KeyHintList, { hints: KEY_HINTS }) : undefined,
      onAccept: autocomplete.accept,
      onActiveDescendantChange: currentActiveDescendantElement => {
        activeDescendantElement.value = currentActiveDescendantElement;
      }
    }))
  };
}
