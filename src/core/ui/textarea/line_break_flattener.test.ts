import { describe, expect, test } from "vitest";
import { flattenLineBreaks } from "@/core/ui/textarea/line_break_flattener";

function flatten(value: string, caret: number): [string, number] {
  const textarea = document.createElement("textarea");

  textarea.value = value;
  textarea.setSelectionRange(caret, caret);
  flattenLineBreaks(textarea);
  return [textarea.value, textarea.selectionStart];
}

describe("flattenLineBreaks", () => {
  test("turns every kind of line break into one space, keeping the caret after them", () => {
    expect(flatten("cat\r\ndog\rfox\nowl", 12)).toEqual(["cat dog fox owl", 11]);
  });

  test("leaves text without line breaks and its caret alone", () => {
    expect(flatten("cat dog", 3)).toEqual(["cat dog", 3]);
  });
});
