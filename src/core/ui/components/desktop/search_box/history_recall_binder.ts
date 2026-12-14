import { HistoryNavigator } from "@/core/ui/components/desktop/search_box/history_navigator";
import { Signal } from "@/core/utils/reactive/signal";
import { countTextareaLines } from "@/core/ui/textarea/textarea_line_counter";

export function bindHistoryRecall(
  textarea: HTMLTextAreaElement,
  { historyNavigator, text, onRecall }: {
    readonly historyNavigator: Pick<HistoryNavigator, "recallOlder" | "recallNewer" | "stopRecalling">;
    readonly text: Signal<string>;
    onRecall: () => void;
  }
): void {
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
      onRecall();
    }
  });
  textarea.addEventListener("input", () => historyNavigator.stopRecalling());
}

function recall(historyNavigator: Pick<HistoryNavigator, "recallOlder" | "recallNewer">, key: string, textarea: HTMLTextAreaElement): string | undefined {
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
