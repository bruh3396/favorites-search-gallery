const LINE_BREAK = /[\r\n]/;
const LINE_BREAKS = /\r\n?|\n/g;

export function flattenLineBreaks(textarea: HTMLTextAreaElement): void {
  if (!LINE_BREAK.test(textarea.value)) {
    return;
  }
  const textBeforeCaret = textarea.value.slice(0, textarea.selectionStart).replace(LINE_BREAKS, " ");

  textarea.value = textBeforeCaret + textarea.value.slice(textarea.selectionStart).replace(LINE_BREAKS, " ");
  textarea.setSelectionRange(textBeforeCaret.length, textBeforeCaret.length);
}
