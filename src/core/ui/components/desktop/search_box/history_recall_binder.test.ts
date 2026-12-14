import { Signal, effect } from "@/core/utils/reactive/signal";
import { describe, expect, test, vi } from "vitest";
import { HistoryNavigator } from "@/core/ui/components/desktop/search_box/history_navigator";
import { bindHistoryRecall } from "@/core/ui/components/desktop/search_box/history_recall_binder";

function setup({ typedText = "", wrapped = false }: { typedText?: string; wrapped?: boolean } = {}): {
  textarea: HTMLTextAreaElement;
  onRecall: ReturnType<typeof vi.fn>;
  press: (key: string, init?: KeyboardEventInit) => KeyboardEvent;
} {
  const textarea = document.createElement("textarea");
  const text = new Signal(typedText);
  const onRecall = vi.fn();

  textarea.style.lineHeight = "20px";
  Object.defineProperty(textarea, "scrollHeight", { value: wrapped ? 40 : 20 });
  document.body.append(textarea);
  effect(() => {
    textarea.value = text.value;
  });
  bindHistoryRecall(textarea, { historyNavigator: new HistoryNavigator({ submittedQueries: new Signal(["dog", "cat"]) }), text, onRecall });
  return {
    textarea,
    onRecall,
    press: (key, init = {}): KeyboardEvent => {
      const event = new KeyboardEvent("keydown", { key, cancelable: true, ...init });

      textarea.dispatchEvent(event);
      return event;
    }
  };
}

describe("bindHistoryRecall", () => {
  test("recalls older queries on ArrowUp with the caret at the start", () => {
    const { textarea, onRecall, press } = setup({ typedText: "fox" });

    press("ArrowUp");
    expect([textarea.value, textarea.selectionStart, onRecall.mock.calls.length]).toEqual(["dog", 0, 1]);
  });

  test("recalls newer text on ArrowDown with the caret at the end", () => {
    const { textarea, press } = setup({ typedText: "fox" });

    press("ArrowUp");
    press("ArrowUp");
    press("ArrowDown");
    expect([textarea.value, textarea.selectionStart]).toEqual(["dog", 3]);
  });

  test("prevents the key's default once it recalls", () => {
    const { press } = setup();

    expect(press("ArrowUp").defaultPrevented).toBe(true);
  });

  test("leaves a key with nothing to recall to the browser", () => {
    const { textarea, onRecall, press } = setup({ typedText: "fox" });

    expect([press("ArrowDown").defaultPrevented, textarea.value, onRecall.mock.calls.length]).toEqual([false, "fox", 0]);
  });

  test("ignores keys other than the arrows", () => {
    const { textarea, press } = setup({ typedText: "fox" });

    press("Enter");
    expect(textarea.value).toBe("fox");
  });

  test.each([
    ["alt", { altKey: true }],
    ["ctrl", { ctrlKey: true }],
    ["meta", { metaKey: true }],
    ["shift", { shiftKey: true }],
    ["composing", { isComposing: true }]
  ])("ignores an arrow with %s", (_label, init) => {
    const { textarea, press } = setup({ typedText: "fox" });

    press("ArrowUp", init);
    expect(textarea.value).toBe("fox");
  });

  test("ignores an arrow another handler already handled", () => {
    const { textarea, press } = setup({ typedText: "fox" });

    textarea.addEventListener("keydown", event => event.preventDefault(), { capture: true });
    press("ArrowUp");
    expect(textarea.value).toBe("fox");
  });

  test("moves the caret inside wrapped text instead of recalling", () => {
    const { textarea, press } = setup({ typedText: "fox", wrapped: true });

    textarea.setSelectionRange(2, 2);
    press("ArrowUp");
    press("ArrowDown");
    expect(textarea.value).toBe("fox");
  });

  test("recalls in wrapped text once the caret is at the edge", () => {
    const { textarea, press } = setup({ typedText: "fox", wrapped: true });

    const recalledTexts: string[] = [];

    textarea.setSelectionRange(0, 0);
    press("ArrowUp");
    recalledTexts.push(textarea.value);
    textarea.setSelectionRange(3, 3);
    press("ArrowDown");
    recalledTexts.push(textarea.value);
    expect(recalledTexts).toEqual(["dog", "fox"]);
  });

  test("starts recalling from the newest query again after typing", () => {
    const { textarea, press } = setup({ typedText: "fox" });

    press("ArrowUp");
    press("ArrowUp");
    textarea.dispatchEvent(new Event("input"));
    press("ArrowUp");
    expect(textarea.value).toBe("dog");
  });
});
