import { describe, expect, test } from "vitest";
import { applyGlass } from "@/core/ui/theme/glass_applier";

describe("applyGlass", () => {
  test("marks the root for the glass styles while enabled", () => {
    const root = document.createElement("div");

    applyGlass(root, { glassEnabled: true });
    expect(root.hasAttribute("data-glass")).toBe(true);
  });

  test("clears the mark once disabled", () => {
    const root = document.createElement("div");

    applyGlass(root, { glassEnabled: true });
    applyGlass(root, { glassEnabled: false });
    expect(root.hasAttribute("data-glass")).toBe(false);
  });
});
