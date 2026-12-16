import { Child, h } from "@/core/ui/h/h";
import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { SearchBoxTextSpan } from "@/core/ui/components/shared/search_box/search_box_text_span";
import { SearchSyntaxKeys } from "@/core/app/shared/search_editor/search_syntax_keys";
import { TextAssist } from "@/core/ui/components/shared/text_assist/text_assist";
import { bindTextAssist } from "@/core/ui/components/shared/text_assist/text_assist_binder";
import { countTextareaLines } from "@/core/ui/textarea/textarea_line_counter";
import { createSearchBoxInput } from "@/core/ui/components/shared/search_box/search_box_input";
import { fitSearchBox } from "@/core/ui/components/shared/search_box/search_box_fitter";
import { insertSearchSyntaxKey } from "@/core/app/shared/search_editor/search_syntax_key_inserter";

export const MobileSearchInputClass = {
  root: "fsg-MobileSearchInput",
  field: "fsg-MobileSearchInput-field",
  input: "fsg-MobileSearchInput-input",
  panel: "fsg-MobileSearchInput-panel"
} as const;

export interface MobileSearchInputProps {
  label: string;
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
  renderSyntaxKeysEndChild?: (keepTextSelection: () => void) => Child;
}

interface TextSelection {
  readonly start: number;
  readonly end: number;
}

export function MobileSearchInput({
  label, placement, editing, text, panel, textAssist, maxLineCount, getTextSpans, fieldStartChild, fieldEndChild, onOverflowChange, search,
  renderSyntaxKeysEndChild
}: MobileSearchInputProps): HTMLElement {
  const { root: input, textarea } = createSearchBoxInput({ label, text, getTextSpans });
  const hidden = computed(() => !editing.value);
  let keptTextSelection: TextSelection | null = null;
  const root: HTMLElement = (
    <div className={MobileSearchInputClass.root} data-placement={placement}>
      <div className={MobileSearchInputClass.field}>
        {fieldStartChild}
        <div className={MobileSearchInputClass.input} hidden={hidden}>{input}</div>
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
          endChild={renderSyntaxKeysEndChild?.(() => {
            keptTextSelection = { start: textarea.selectionStart, end: textarea.selectionEnd };
          })}
        />
      </div>
      <div className={MobileSearchInputClass.panel} hidden={hidden}>{panel}</div>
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
    const { start, end } = keptTextSelection ?? { start: textarea.value.length, end: textarea.value.length };

    keptTextSelection = null;
    textarea.focus({ preventScroll: true });
    textarea.setSelectionRange(Math.min(start, textarea.value.length), Math.min(end, textarea.value.length));
    fit();
  });
  return root;
}
