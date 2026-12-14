import { fitTextarea } from "@/core/ui/textarea/textarea_fitter";

const LINE_COUNT_PROPERTY = "--fsg-SearchBox-line-count";

export function fitSearchBox(textarea: HTMLTextAreaElement, root: HTMLElement, maxLineCount: number): void {
  fitTextarea(textarea, { sizedElement: root, lineCountProperty: LINE_COUNT_PROPERTY, maxLineCount });
}
