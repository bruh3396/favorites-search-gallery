import { Child, h } from "@/core/ui/h/h";
import { Readable, Signal, effect } from "@/core/utils/reactive/signal";
import { HistoryNavigator } from "@/core/ui/components/search_box/history_navigator";
import { IconButton } from "@/core/ui/components/icon_button/icon_button";
import { Occurrence } from "@/core/utils/reactive/occurrence";
import { PopoverClass } from "@/core/ui/components/popover/popover";
import { SearchBoxTextSpan } from "@/core/ui/components/search_box/search_box_text_span";
import { TextAssist } from "@/core/ui/components/text_assist/text_assist";
import { bindTextAssist } from "@/core/ui/components/text_assist/text_assist_binder";
import { countTextareaLines } from "@/core/ui/textarea/textarea_line_counter";
import { createSearchBoxInput } from "@/core/ui/components/search_box/search_box_input";
import { fitSearchBox } from "@/core/ui/components/search_box/search_box_fitter";
import { onCleanup } from "@/core/utils/reactive/scope";

export const SearchBoxClass = {
  root: "fsg-SearchBox",
  field: "fsg-SearchBox-field",
  submit: "fsg-SearchBox-submit",
  clear: "fsg-SearchBox-clear",
  popup: "fsg-SearchBox-popup"
} as const;

const MAX_LINE_COUNT = 8;

export interface SearchBoxProps {
  label: string;
  query: Readable<string>;
  submittedQueries?: Readable<readonly string[]>;
  trailingChild?: Child;
  fieldPopupChild?: Child;
  focusRequests?: Occurrence<void>;
  appendRequests?: Occurrence<string>;
  textAssist?: TextAssist;
  activeDescendantElement?: Readable<HTMLElement | null>;
  getTextSpans?: (text: string) => readonly SearchBoxTextSpan[];
  onSearch: (query: string) => void;
  searchElsewhere?: (query: string) => void;
}

export function SearchBox({
  label, query, submittedQueries, trailingChild, fieldPopupChild, focusRequests, appendRequests, textAssist, activeDescendantElement,
  getTextSpans, onSearch, searchElsewhere
}: SearchBoxProps): HTMLElement {
  const root = <search className={SearchBoxClass.root} />;
  const text = new Signal("");
  const searchBoxInput = createSearchBoxInput({ label, text, getTextSpans });
  const { textarea } = searchBoxInput;
  const submitButton = <IconButton className={SearchBoxClass.submit} icon="search" label="Search" type="submit" />;
  const historyNavigator = submittedQueries === undefined ? undefined : new HistoryNavigator({ submittedQueries });
  const field = (
    <form
      className={SearchBoxClass.field}
      onSubmit={event => {
        event.preventDefault();
        historyNavigator?.stopRecalling();
        onSearch(textarea.value);
      }}
    >
      {submitButton}
      {searchBoxInput.root}
      <IconButton
        className={SearchBoxClass.clear}
        icon="close"
        label="Clear Search"
        onClick={() => {
          text.value = "";
          historyNavigator?.stopRecalling();
          fitSearchBox(textarea, root, MAX_LINE_COUNT);
          textarea.focus();
        }}
      />
      {trailingChild}
    </form>
  ) as HTMLFormElement;

  if (textAssist !== undefined) {
    bindTextAssist(textarea, { textAssist, activeDescendantElement });
  }
  textarea.addEventListener("keydown", event => {
    if (event.defaultPrevented) {
      return;
    }

    if (event.key === "Escape" && !event.isComposing) {
      event.preventDefault();
      textarea.blur();
      return;
    }

    if (event.key !== "Enter" || event.isComposing) {
      return;
    }
    event.preventDefault();

    if (!event.shiftKey) {
      field.requestSubmit();
    }
  });
  effect(() => {
    text.value = query.value;
  });
  textarea.addEventListener("input", () => fitSearchBox(textarea, root, MAX_LINE_COUNT));
  textarea.addEventListener("focus", () => fitSearchBox(textarea, root, MAX_LINE_COUNT));

  if (historyNavigator !== undefined) {
    textarea.addEventListener("keydown", event => {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }
      const recalledText = recall(historyNavigator, event.key, textarea);

      if (recalledText !== undefined) {
        event.preventDefault();
        const caret = event.key === "ArrowUp" ? 0 : recalledText.length;

        text.value = recalledText;
        textarea.setSelectionRange(caret, caret);
        fitSearchBox(textarea, root, MAX_LINE_COUNT);
      }
    });
    textarea.addEventListener("input", () => historyNavigator.stopRecalling());
  }

  if (focusRequests !== undefined) {
    onCleanup(focusRequests.on(() => textarea.focus()));
  }

  if (appendRequests !== undefined) {
    onCleanup(appendRequests.on(appendedText => {
      text.value = [text.peek().trimEnd(), appendedText].filter(Boolean).join(" ");
      historyNavigator?.stopRecalling();
      textarea.focus();
      textarea.setSelectionRange(text.peek().length, text.peek().length);
      fitSearchBox(textarea, root, MAX_LINE_COUNT);
    }));
  }

  if (searchElsewhere !== undefined) {
    submitButton.addEventListener("contextmenu", event => {
      event.preventDefault();
      searchElsewhere(textarea.value);
    });
    submitButton.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        searchElsewhere(textarea.value);
      }
    });
  }
  root.append(field, <div className={`${PopoverClass.root} ${SearchBoxClass.popup}`}>{fieldPopupChild}</div>);
  return root;
}

function recall(historyNavigator: HistoryNavigator, key: string, textarea: HTMLTextAreaElement): string | undefined {
  switch (key) {
    case "ArrowUp":
      return isWrapped(textarea) && !isCaretAt(textarea, 0) ? undefined : historyNavigator.recallOlder(textarea.value);
    case "ArrowDown":
      return isWrapped(textarea) && !isCaretAt(textarea, textarea.value.length) ? undefined : historyNavigator.recallNewer();
    default:
      return undefined;
  }
}

function isWrapped(textarea: HTMLTextAreaElement): boolean {
  return countTextareaLines(textarea) > 1;
}

function isCaretAt(textarea: HTMLTextAreaElement, index: number): boolean {
  return textarea.selectionStart === index && textarea.selectionEnd === index;
}
