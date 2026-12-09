import { describe, expect, test } from "vitest";
import { MemoryNavigator } from "@/adapters/memory/ports/navigator/memory_navigator";

describe("MemoryNavigator", () => {
  test("records each place it was asked to open, in order", () => {
    const navigator = new MemoryNavigator();

    navigator.open("data:image/png;base64,AA");
    navigator.open("#search-apple");
    expect(navigator.opened).toEqual(["data:image/png;base64,AA", "#search-apple"]);
  });

  test("records each place it was asked to load in the current tab, apart from those opened", () => {
    const navigator = new MemoryNavigator();

    navigator.navigate("#search-apple");
    navigator.open("#post-1");
    expect([navigator.navigated, navigator.opened]).toEqual([["#search-apple"], ["#post-1"]]);
  });
});
