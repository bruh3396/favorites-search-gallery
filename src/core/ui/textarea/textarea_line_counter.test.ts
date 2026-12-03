import { describe, expect, test } from "vitest";
import { countTextareaLines } from "@/core/ui/textarea/textarea_line_counter";

function createTextarea(lineHeight: string, scrollHeight: number): HTMLTextAreaElement {
  const textarea = document.createElement("textarea");

  textarea.style.lineHeight = lineHeight;
  Object.defineProperty(textarea, "scrollHeight", { value: scrollHeight });
  document.body.append(textarea);
  return textarea;
}

describe("countTextareaLines", () => {
  test("counts the lines the text fills", () => {
    expect(countTextareaLines(createTextarea("20px", 60))).toBe(3);
  });

  test("rounds a partly filled line to the nearest whole line", () => {
    expect([countTextareaLines(createTextarea("20px", 65)), countTextareaLines(createTextarea("20px", 75))]).toEqual([3, 4]);
  });

  test("counts one line when the line height isn't a length", () => {
    expect(countTextareaLines(createTextarea("normal", 60))).toBe(1);
  });
});
