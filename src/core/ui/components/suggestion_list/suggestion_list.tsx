import { Child, h } from "@/core/ui/h/h";
import { Readable, computed, effect } from "@/core/utils/reactive/signal";
import { KeyedList } from "@/core/ui/h/keyed_list";
import { ListboxClass } from "@/core/ui/components/listbox/listbox";
import { Suggestion } from "@/core/ui/components/suggestion_list/suggestion";
import { createIcon } from "@/core/ui/components/icon/icon";

export const SuggestionListClass = {
  root: "fsg-SuggestionList",
  row: "fsg-SuggestionList-row",
  icon: "fsg-SuggestionList-icon",
  text: "fsg-SuggestionList-text",
  match: "fsg-SuggestionList-match",
  detail: "fsg-SuggestionList-detail",
  rows: "fsg-SuggestionList-rows",
  footer: "fsg-SuggestionList-footer",
  footerLink: "fsg-SuggestionList-footerLink"
} as const;

type SuggestionListSize = "medium" | "large";

export interface SuggestionListProps {
  suggestions: Readable<readonly Suggestion[]>;
  highlightedIndex: Readable<number | null>;
  size?: SuggestionListSize;
  direction?: "down" | "up";
  footerLink?: { label: string; onChoose: () => void };
  footerChild?: Child;
  onAccept: (suggestion: Suggestion) => void;
  onActiveDescendantChange?: (activeDescendantElement: HTMLElement | null) => void;
}

export function SuggestionList({
  suggestions, highlightedIndex, size: suggestionListSize = "medium", direction = "down", footerLink, footerChild, onAccept, onActiveDescendantChange
}: SuggestionListProps): HTMLElement {
  const renderedSuggestions = new KeyedList<Suggestion>({
    getKey: (suggestion): string => JSON.stringify(suggestion),
    create: (suggestion): HTMLElement => <Row suggestion={suggestion} onAccept={onAccept} />
  });
  const rowElements = computed(() => renderedSuggestions.reconcile(suggestions.value));
  const list = <ul className={SuggestionListClass.rows} role="listbox" />;
  const root = (
    <div
      className={`${ListboxClass.root} ${SuggestionListClass.root}`}
      data-size={suggestionListSize}
      data-direction={direction}
      onMousedown={event => event.preventDefault()}
    >
      {list}
      {(footerLink !== undefined || footerChild !== undefined) && (
        <div className={SuggestionListClass.footer}>
          {footerLink !== undefined && (
            <button type="button" className={SuggestionListClass.footerLink} tabIndex={-1} onClick={footerLink.onChoose}>{footerLink.label}</button>
          )}
          {footerChild}
        </div>
      )}
    </div>
  );

  effect(() => {
    if (direction === "down") {
      list.replaceChildren(...rowElements.value);
      return;
    }
    list.replaceChildren(...rowElements.value.toReversed());
    list.scrollTop = list.scrollHeight;
  });
  effect(() => {
    const currentHighlightedIndex = highlightedIndex.value;

    rowElements.value.forEach((rowElement, index) => rowElement.setAttribute("aria-selected", String(index === currentHighlightedIndex)));

    const activeDescendantElement = currentHighlightedIndex === null ? null : rowElements.value[currentHighlightedIndex] ?? null;

    activeDescendantElement?.scrollIntoView?.({ block: "nearest" });
    onActiveDescendantChange?.(activeDescendantElement);
  });
  return root;
}

function Row({ suggestion, onAccept }: Pick<SuggestionListProps, "onAccept"> & { suggestion: Suggestion }): HTMLElement {
  const { text, textClassName, matchedLength = 0, icon, detail } = suggestion;
  return (
    <li className={`${ListboxClass.option} ${SuggestionListClass.row}`} role="option" onClick={() => onAccept(suggestion)}>
      {icon !== undefined && createIcon(icon, SuggestionListClass.icon)}
      <span className={textClassName === undefined ? SuggestionListClass.text : `${SuggestionListClass.text} ${textClassName}`}>
        <b className={SuggestionListClass.match}>{text.slice(0, matchedLength)}</b>
        {text.slice(matchedLength)}
      </span>
      {detail !== undefined && <span className={SuggestionListClass.detail}>{detail}</span>}
    </li>
  );
}
