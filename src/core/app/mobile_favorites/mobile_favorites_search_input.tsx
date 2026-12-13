import { Child, h } from "@/core/ui/h/h";
import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { SearchBoxTextSpan } from "@/core/ui/components/search_box/search_box_text_span";
import { SearchSyntaxKeys } from "@/core/app/mobile_favorites/search_syntax_keys";
import { TextAssist } from "@/core/ui/components/text_assist/text_assist";
import { bindTextAssist } from "@/core/ui/components/text_assist/text_assist_binder";
import { countTextareaLines } from "@/core/ui/textarea/textarea_line_counter";
import { createSearchBoxInput } from "@/core/ui/components/search_box/search_box_input";
import { fitSearchBox } from "@/core/ui/components/search_box/search_box_fitter";
import { insertSearchSyntaxKey } from "@/core/app/mobile_favorites/search_syntax_key_inserter";

export const MobileFavoritesSearchInputClass = {
  root: "fsg-MobileFavoritesSearchInput",
  field: "fsg-MobileFavoritesSearchInput-field",
  input: "fsg-MobileFavoritesSearchInput-input",
  panel: "fsg-MobileFavoritesSearchInput-panel"
} as const;

const LABEL = "Search Favorites";

export interface MobileFavoritesSearchInputProps {
  placement: "bar" | "page";
  editing: Readable<boolean>;
  text: Signal<string>;
  panel: Node;
  textAssist: TextAssist;
  maxLineCount: number;
  getTextSpans: (text: string) => readonly SearchBoxTextSpan[];
  fieldStartChild?: Child;
  fieldEndChild?: Child;
  onOverflowChange?: (overflowing: boolean) => void;
  search: (query: string) => void;
}

export function MobileFavoritesSearchInput({
  placement, editing, text, panel, textAssist, maxLineCount, getTextSpans, fieldStartChild, fieldEndChild, onOverflowChange, search
}: MobileFavoritesSearchInputProps): HTMLElement {
  const { root: input, textarea } = createSearchBoxInput({ label: LABEL, text, getTextSpans });
  const hidden = computed(() => !editing.value);
  const root: HTMLElement = (
    <div className={MobileFavoritesSearchInputClass.root} data-placement={placement}>
      <div className={MobileFavoritesSearchInputClass.field}>
        {fieldStartChild}
        <div className={MobileFavoritesSearchInputClass.input} hidden={hidden}>{input}</div>
        {fieldEndChild}
      </div>
      <div hidden={hidden}>
        <SearchSyntaxKeys
          insert={searchSyntaxKey => {
            const inserted = insertSearchSyntaxKey(textarea.value, { start: textarea.selectionStart, end: textarea.selectionEnd }, searchSyntaxKey);

            textarea.value = inserted.text;
            textarea.setSelectionRange(inserted.caret, inserted.caret);
            textarea.dispatchEvent(new Event("input", { bubbles: true }));
          }}
        />
      </div>
      <div className={MobileFavoritesSearchInputClass.panel} hidden={hidden}>{panel}</div>
    </div>
  );

  function fit(): void {
    fitSearchBox(textarea, root, maxLineCount);
    onOverflowChange?.(countTextareaLines(textarea) > maxLineCount);
  }

  bindTextAssist(textarea, { textAssist });
  textarea.setAttribute("enterkeyhint", "search");
  textarea.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.key !== "Enter" || event.isComposing) {
      return;
    }
    event.preventDefault();
    search(text.peek());
  });
  effect(() => {
    void text.value;
    fit();
  });
  effect(() => {
    if (!editing.value) {
      textarea.blur();
      return;
    }
    textarea.focus({ preventScroll: true });
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    fit();
  });
  return root;
}
