import { describe, expect, test } from "vitest";
import { formatCommandShortcut } from "@/core/ui/key_bindings/command_shortcut_formatter";

describe("formatCommandShortcut", () => {
  test("labels the first bound key", () => {
    expect(formatCommandShortcut(["ArrowRight", "d"])).toBe("→");
  });

  test("returns nothing for an unbound command", () => {
    expect(formatCommandShortcut([])).toBeUndefined();
  });
});
