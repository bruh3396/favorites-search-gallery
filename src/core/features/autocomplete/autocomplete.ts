import { Readable, Signal } from "@/core/utils/reactive/signal";
import { AutocompleteSuggestion } from "@/core/features/autocomplete/autocomplete_suggestion";
import { Emitter } from "@/core/utils/reactive/emitter";
import { FoundSearchTerm } from "@/core/domain/search/syntax/scanners/found_search_term";
import { Occurrence } from "@/core/utils/reactive/occurrence";
import { Suggester } from "@/core/features/autocomplete/suggester";
import { Suggestion } from "@/core/ui/components/shared/suggestion_list/suggestion";
import { SuggestionListProps } from "@/core/ui/components/shared/suggestion_list/suggestion_list";
import { TextAssist } from "@/core/ui/components/shared/text_assist/text_assist";
import { TextEdit } from "@/core/ui/components/shared/text_assist/text_edit";
import { findSearchTerm } from "@/core/domain/search/syntax/scanners/search_term_finder";
import { isSearchExpressionOperator } from "@/core/domain/search/syntax/search_expression_operator";
import { isWildcardTerm } from "@/core/domain/search/syntax/parsers/wildcard_term";

export interface AutocompleteConfiguration {
  readonly direction: NonNullable<SuggestionListProps["direction"]>;
}

export const DEFAULT_AUTOCOMPLETE_CONFIGURATION: AutocompleteConfiguration = {
  direction: "down"
};

export interface AutocompleteDependencies {
  suggesters: readonly Suggester[];
}

export class Autocomplete implements TextAssist {
  private foundSearchTerm: FoundSearchTerm | undefined;
  private revision = 0;
  private previousSuggestions: readonly (readonly AutocompleteSuggestion[])[] = [];
  readonly #suggestions = new Signal<readonly AutocompleteSuggestion[]>([]);
  readonly #highlightedIndex = new Signal<number | null>(null);
  readonly #textEdits = new Emitter<TextEdit>();

  constructor(
    private readonly configuration: AutocompleteConfiguration,
    private readonly dependencies: AutocompleteDependencies
  ) { }

  public get suggestions(): Readable<readonly Suggestion[]> {
    return this.#suggestions;
  }

  public get highlightedIndex(): Readable<number | null> {
    return this.#highlightedIndex;
  }

  public get textEdits(): Occurrence<TextEdit> {
    return this.#textEdits;
  }

  public readonly accept = (suggestion: Suggestion): void => {
    this.replaceSearchTerm(suggestion, suggestion.acceptedText ?? suggestion.text);
  };

  public update(query: string, caret: number): void {
    this.foundSearchTerm = findSearchTerm(query, caret);
    this.revision += 1;
    this.#highlightedIndex.value = null;
    this.showSuggestions(query);
  }

  public close(): void {
    this.foundSearchTerm = undefined;
    this.revision += 1;
    this.previousSuggestions = [];
    this.#suggestions.value = [];
    this.#highlightedIndex.value = null;
  }

  public handleKey(event: KeyboardEvent): boolean {
    const currentSuggestions = this.#suggestions.peek();

    if (currentSuggestions.length === 0 || hasForeignModifier(event)) {
      return false;
    }
    const currentHighlightedIndex = this.#highlightedIndex.peek();

    if (event.shiftKey) {
      this.acceptWildcard(currentSuggestions[currentHighlightedIndex ?? 0]);
      return true;
    }

    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        const step = (event.key === "ArrowDown") === (this.configuration.direction === "down") ? 1 : -1;

        this.#highlightedIndex.value = ((currentHighlightedIndex ?? 0) + step + currentSuggestions.length) % currentSuggestions.length;
        return true;
      }
      case "Tab":
        this.accept(currentSuggestions[currentHighlightedIndex ?? 0]);
        return true;
      case "Enter":
        if (currentHighlightedIndex === null) {
          return false;
        }
        this.accept(currentSuggestions[currentHighlightedIndex]);
        return true;
      case "Escape":
        this.close();
        return true;
      case "ArrowLeft":
      case "ArrowRight":
      case "Home":
      case "End":
        this.close();
        return false;
      default:
        return false;
    }
  }

  private acceptWildcard(autocompleteSuggestion: AutocompleteSuggestion): void {
    const { wildcardText, acceptedText, text } = autocompleteSuggestion;

    this.replaceSearchTerm(autocompleteSuggestion, wildcardText ?? acceptedText ?? text);
  }

  private replaceSearchTerm(suggestion: Suggestion, text: string): void {
    if (this.foundSearchTerm !== undefined) {
      const { start, end } = this.foundSearchTerm;

      this.#textEdits.emit({ start, end, text });
      suggestion.onAccept?.();
    }
  }

  private showSuggestions(query: string): void {
    const { foundSearchTerm } = this;
    const currentRevision = this.revision;

    if (foundSearchTerm === undefined || isUnsuggestable(query, foundSearchTerm)) {
      this.previousSuggestions = [];
      this.#suggestions.value = [];
      return;
    }
    const prefix = foundSearchTerm.prefix.toLowerCase();
    const suggested = this.dependencies.suggesters.map(suggester => suggester.suggest(prefix));
    const shown = suggested.map((suggestions, index) => (suggestions instanceof Promise ? this.keepPreviousSuggestions(index, prefix) : suggestions));
    const show = (): void => {
      this.previousSuggestions = [...shown];
      this.#suggestions.value = shown.flat().map(autocompleteSuggestion => ({ ...autocompleteSuggestion, matchedLength: prefix.length }));
    };
    const settle = (index: number, autocompleteSuggestions: readonly AutocompleteSuggestion[]): void => {
      if (currentRevision === this.revision) {
        shown[index] = autocompleteSuggestions;
        show();
      }
    };

    show();
    suggested.forEach((suggestions, index) => {
      if (suggestions instanceof Promise) {
        suggestions.then(autocompleteSuggestions => settle(index, autocompleteSuggestions), () => settle(index, []));
      }
    });
  }

  private keepPreviousSuggestions(suggesterIndex: number, prefix: string): readonly AutocompleteSuggestion[] {
    return (this.previousSuggestions[suggesterIndex] ?? []).filter(autocompleteSuggestion => autocompleteSuggestion.text.toLowerCase().startsWith(prefix));
  }
}

function hasForeignModifier(event: KeyboardEvent): boolean {
  return event.isComposing || event.altKey || event.ctrlKey || event.metaKey || (event.shiftKey && event.key !== "Tab");
}

function isUnsuggestable(query: string, { start, end, prefix }: FoundSearchTerm): boolean {
  return isWildcardTerm(query.slice(start, end)) || isSearchExpressionOperator(prefix) || prefix === "-";
}
