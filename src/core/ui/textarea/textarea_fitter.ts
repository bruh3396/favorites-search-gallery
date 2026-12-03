import { countTextareaLines } from "@/core/ui/textarea/textarea_line_counter";

export function fitTextarea(
  textarea: HTMLTextAreaElement,
  { sizedElement, lineCountProperty, maxLineCount }: { sizedElement: HTMLElement; lineCountProperty: string; maxLineCount: number }
): void {
  sizedElement.style.setProperty(lineCountProperty, "1");
  sizedElement.style.setProperty(lineCountProperty, String(Math.min(Math.max(countTextareaLines(textarea), 1), maxLineCount)));
}
