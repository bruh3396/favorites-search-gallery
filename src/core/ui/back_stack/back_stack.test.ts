import { describe, expect, test, vi } from "vitest";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { MemoryHistory } from "@/adapters/memory/ports/history/memory_history";

function setup(): { backStack: BackStack; history: MemoryHistory } {
  const history = new MemoryHistory();
  const backStack = new BackStack({ history });

  backStack.load();
  return { backStack, history };
}

describe("BackStack", () => {
  test("records each layer in history at its depth", () => {
    const { backStack, history } = setup();

    backStack.push(vi.fn());
    backStack.push(vi.fn());
    expect(history.depths).toEqual([0, 1, 2]);
  });

  test("closes the top layer when the user goes back", () => {
    const { backStack, history } = setup();
    const closeBottom = vi.fn();
    const closeTop = vi.fn();

    backStack.push(closeBottom);
    backStack.push(closeTop);
    history.back(1);
    expect([closeBottom.mock.calls.length, closeTop.mock.calls.length]).toEqual([0, 1]);
  });

  test("closes every layer above the depth the user goes back to, top first", () => {
    const { backStack, history } = setup();
    const closed: string[] = [];

    backStack.push(() => closed.push("bottom"));
    backStack.push(() => closed.push("top"));
    history.back(2);
    expect(closed).toEqual(["top", "bottom"]);
  });

  test("steps back off an entry left over from before a reload", () => {
    const history = new MemoryHistory([0, 1]);

    new BackStack({ history }).load();
    expect(history.depths).toEqual([0]);
  });

  test("steps back off an entry Forward reaches with no layer behind it, so the next layer still closes on Back", () => {
    const { backStack, history } = setup();
    const close = vi.fn();

    backStack.push(vi.fn());
    history.back(1);
    history.forward(1);
    backStack.push(close);
    history.back(1);
    expect([close.mock.calls.length, history.depths]).toEqual([1, [0]]);
  });

  describe("back", () => {
    test("closes the top layer and moves history back once", () => {
      const { backStack, history } = setup();
      const close = vi.fn();

      backStack.push(close);
      backStack.back();
      expect([close.mock.calls.length, history.depths]).toEqual([1, [0]]);
    });

    test("closes each layer once, ignoring the pop its own step back causes", () => {
      const { backStack } = setup();
      const closeBottom = vi.fn();
      const closeTop = vi.fn();

      backStack.push(closeBottom);
      backStack.push(closeTop);
      backStack.back();
      expect([closeBottom.mock.calls.length, closeTop.mock.calls.length]).toEqual([0, 1]);
    });

    test("does nothing with no layer open", () => {
      const { backStack, history } = setup();
      const back = vi.spyOn(history, "back");

      backStack.back();
      expect(back).not.toHaveBeenCalled();
    });
  });
});
