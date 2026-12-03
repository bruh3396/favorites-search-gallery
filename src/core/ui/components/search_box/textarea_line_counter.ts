export function countTextareaLines(textarea: HTMLTextAreaElement): number {
  const lineHeight = parseFloat(textarea.ownerDocument.defaultView!.getComputedStyle(textarea).lineHeight);
  return lineHeight > 0 ? Math.round(textarea.scrollHeight / lineHeight) : 1;
}
