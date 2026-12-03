import { describe, expect, test } from "vitest";
import { fitTextarea } from "@/core/ui/textarea/textarea_fitter";

const LINE_COUNT_PROPERTY = "--test-line-count";

function fit(scrollHeight: number, maxLineCount = 8): string {
  const sizedElement = document.createElement("div");
  const textarea = document.createElement("textarea");

  textarea.style.lineHeight = "20px";
  Object.defineProperty(textarea, "scrollHeight", { value: scrollHeight });
  sizedElement.append(textarea);
  document.body.append(sizedElement);
  fitTextarea(textarea, { sizedElement, lineCountProperty: LINE_COUNT_PROPERTY, maxLineCount });
  sizedElement.remove();
  return sizedElement.style.getPropertyValue(LINE_COUNT_PROPERTY);
}

describe("fitTextarea", () => {
  test("sizes the element to the lines its text fills", () => {
    expect(fit(60)).toBe("3");
  });

  test("stops growing at the most lines allowed", () => {
    expect(fit(400, 4)).toBe("4");
  });

  test("keeps at least one line for empty text", () => {
    expect(fit(0)).toBe("1");
  });
});
