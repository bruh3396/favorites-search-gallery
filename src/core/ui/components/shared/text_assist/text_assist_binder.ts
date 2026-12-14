import { Readable, effect } from "@/core/utils/reactive/signal";
import { TextAssist } from "@/core/ui/components/shared/text_assist/text_assist";
import { TextEdit } from "@/core/ui/components/shared/text_assist/text_edit";
import { onCleanup } from "@/core/utils/reactive/scope";

export function bindTextAssist(
  field: HTMLInputElement | HTMLTextAreaElement,
  { textAssist, activeDescendantElement }: { readonly textAssist: TextAssist; readonly activeDescendantElement?: Readable<HTMLElement | null> }
): void {
  const element: HTMLElement = field;

  element.setAttribute("aria-autocomplete", "list");
  element.addEventListener("keydown", event => {
    if (textAssist.handleKey(event)) {
      event.preventDefault();
    }
  });
  element.addEventListener("input", () => textAssist.update(field.value, field.selectionStart ?? field.value.length));
  element.addEventListener("blur", () => textAssist.close());
  element.addEventListener("click", () => textAssist.close());
  onCleanup(textAssist.textEdits.on(textEdit => applyTextEdit(field, textEdit)));

  if (activeDescendantElement !== undefined) {
    effect(() => {
      field.ariaActiveDescendantElement = activeDescendantElement.value;
    });
  }
}

function applyTextEdit(field: HTMLInputElement | HTMLTextAreaElement, { start, end, text }: TextEdit): void {
  field.setSelectionRange(start, end);
  field.ownerDocument.execCommand("insertText", false, text);
}
