import { countTextareaLines } from "@/core/ui/components/search_box/textarea_line_counter";

const LINE_COUNT_PROPERTY = "--fsg-SearchBox-line-count";

export function fitSearchBox(textarea: HTMLTextAreaElement, root: HTMLElement, maxLineCount: number): void {
  root.style.setProperty(LINE_COUNT_PROPERTY, "1");
  root.style.setProperty(LINE_COUNT_PROPERTY, String(Math.min(Math.max(countTextareaLines(textarea), 1), maxLineCount)));
}
