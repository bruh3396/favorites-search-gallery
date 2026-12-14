import { describe, expect, test } from "vitest";
import { fitSearchBox } from "@/core/ui/components/shared/search_box/search_box_fitter";

describe("fitSearchBox", () => {
  test("sizes the box to the lines its text fills", () => {
    const root = document.createElement("div");
    const textarea = document.createElement("textarea");

    textarea.style.lineHeight = "20px";
    Object.defineProperty(textarea, "scrollHeight", { value: 60 });
    root.append(textarea);
    document.body.append(root);
    fitSearchBox(textarea, root, 8);
    root.remove();
    expect(root.style.getPropertyValue("--fsg-SearchBox-line-count")).toBe("3");
  });
});
