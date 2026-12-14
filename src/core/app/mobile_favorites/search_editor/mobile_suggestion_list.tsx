import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { KeyedList } from "@/core/ui/h/keyed_list";
import { Suggestion } from "@/core/ui/components/shared/suggestion_list/suggestion";
import { createIcon } from "@/core/ui/components/shared/icon/icon";
import { h } from "@/core/ui/h/h";

export const MobileSuggestionListClass = {
  root: "fsg-MobileSuggestionList",
  row: "fsg-MobileSuggestionList-row",
  icon: "fsg-MobileSuggestionList-icon",
  text: "fsg-MobileSuggestionList-text",
  match: "fsg-MobileSuggestionList-match",
  detail: "fsg-MobileSuggestionList-detail"
} as const;

export interface MobileSuggestionListProps {
  suggestions: Readable<readonly Suggestion[]>;
  highlightedIndex: Readable<number | null>;
  onAccept: (suggestion: Suggestion) => void;
}

export function MobileSuggestionList({ suggestions, highlightedIndex, onAccept }: MobileSuggestionListProps): HTMLElement {
  const renderedSuggestions = new KeyedList<Suggestion>({
    getKey: (suggestion): string => JSON.stringify(suggestion),
    create: (suggestion): HTMLElement => {
      const { text, textClassName, matchedLength = 0, icon, detail } = suggestion;
      return (
        <li className={MobileSuggestionListClass.row} role="option" onClick={() => onAccept(suggestion)}>
          {icon !== undefined && createIcon(icon, MobileSuggestionListClass.icon)}
          <span className={textClassName === undefined ? MobileSuggestionListClass.text : `${MobileSuggestionListClass.text} ${textClassName}`}>
            <b className={MobileSuggestionListClass.match}>{text.slice(0, matchedLength)}</b>
            {text.slice(matchedLength)}
          </span>
          {detail !== undefined && <span className={MobileSuggestionListClass.detail}>{detail}</span>}
        </li>
      );
    }
  });
  const rowElements = computed(() => renderedSuggestions.reconcile(suggestions.value));
  const root = <ul className={MobileSuggestionListClass.root} role="listbox" onMousedown={event => event.preventDefault()} />;

  effect(() => root.replaceChildren(...rowElements.value));
  effect(() => {
    const currentHighlightedIndex = highlightedIndex.value;

    rowElements.value.forEach((rowElement, index) => rowElement.setAttribute("aria-selected", String(index === currentHighlightedIndex)));

    if (currentHighlightedIndex !== null) {
      rowElements.value[currentHighlightedIndex]?.scrollIntoView?.({ block: "nearest" });
    }
  });
  return root;
}
