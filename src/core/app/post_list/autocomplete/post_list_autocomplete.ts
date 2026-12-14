import { Autocomplete, AutocompleteConfiguration } from "@/core/features/autocomplete/autocomplete";
import { Child, h } from "@/core/ui/h/h";
import { DEFAULT_SNIPPET_SUGGESTER_CONFIGURATION, SnippetSuggester, SnippetSuggesterDependencies } from "@/core/app/shared/snippet_suggester";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { RemoteTagSuggester, RemoteTagSuggesterConfiguration } from "@/core/features/autocomplete/remote_tag_suggester";
import { RemoteTagSuggestions } from "@/core/boundary/ports/remote_tag_suggestions/remote_tag_suggestions";
import { Scheduler } from "@/core/utils/time/scheduler";
import { SuggestionList } from "@/core/ui/components/shared/suggestion_list/suggestion_list";
import { TextAssist } from "@/core/ui/components/shared/text_assist/text_assist";

export interface PostListAutocompleteDependencies {
  remoteTagSuggestions: Pick<RemoteTagSuggestions, "fetch">;
  snippetLibrary: SnippetSuggesterDependencies["snippetLibrary"];
  scheduler: Pick<Scheduler, "schedule">;
}

export interface PostListAutocomplete {
  readonly textAssist: TextAssist;
  readonly activeDescendantElement: Readable<HTMLElement | null>;
  readonly popupChild: Child;
}

const AUTOCOMPLETE_CONFIGURATION: AutocompleteConfiguration = {
  direction: "up"
};
const REMOTE_TAG_SUGGESTER_CONFIGURATION: RemoteTagSuggesterConfiguration = {
  delay: 0,
  maxSuggestionCount: 10
};

export function createPostListAutocomplete(dependencies: PostListAutocompleteDependencies): PostListAutocomplete {
  const { remoteTagSuggestions, snippetLibrary, scheduler } = dependencies;
  const autocomplete = new Autocomplete(AUTOCOMPLETE_CONFIGURATION, {
    suggesters: [
      new SnippetSuggester(DEFAULT_SNIPPET_SUGGESTER_CONFIGURATION, { snippetLibrary }),
      new RemoteTagSuggester(REMOTE_TAG_SUGGESTER_CONFIGURATION, { remoteTagSuggestions, scheduler })
    ]
  });
  const activeDescendantElement = new Signal<HTMLElement | null>(null);
  return {
    textAssist: autocomplete,
    activeDescendantElement,
    popupChild: h("div", { hidden: computed(() => autocomplete.suggestions.value.length === 0) }, h(SuggestionList, {
      suggestions: autocomplete.suggestions,
      highlightedIndex: autocomplete.highlightedIndex,
      direction: AUTOCOMPLETE_CONFIGURATION.direction,
      onAccept: autocomplete.accept,
      onActiveDescendantChange: currentActiveDescendantElement => {
        activeDescendantElement.value = currentActiveDescendantElement;
      }
    }))
  };
}
