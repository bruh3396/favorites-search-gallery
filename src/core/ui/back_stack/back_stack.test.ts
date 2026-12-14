import { describe, expect, test, vi } from "vitest";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { MemoryHistory } from "@/adapters/memory/ports/history/memory_history";
import { Signal } from "@/core/utils/reactive/signal";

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

  describe("layerCount", () => {
    test("counts the open layers", () => {
      const { backStack } = setup();
      const counts = [backStack.layerCount];

      backStack.push(vi.fn());
      counts.push(backStack.layerCount);
      backStack.back();
      expect([...counts, backStack.layerCount]).toEqual([0, 1, 0]);
    });
  });

  describe("openLayer", () => {
    test("opens the layer until Back closes it", () => {
      const { backStack, history } = setup();
      const open = new Signal(false);

      backStack.openLayer(open);
      const wasOpen = open.value;

      history.back(1);
      expect([wasOpen, open.value]).toEqual([true, false]);
    });
  });

  describe("replace", () => {
    test("closes the top layer and takes its history entry, so one Back closes the new layer", () => {
      const { backStack, history } = setup();
      const closeReplaced = vi.fn();
      const closeReplacing = vi.fn();

      backStack.push(closeReplaced);
      backStack.replace(closeReplacing);
      const replacedDepths = [...history.depths];

      history.back(1);
      expect([closeReplaced.mock.calls.length, replacedDepths, closeReplacing.mock.calls.length]).toEqual([1, [0, 1], 1]);
    });

    test("pushes the layer when none is open", () => {
      const { backStack, history } = setup();

      backStack.replace(vi.fn());
      expect(history.depths).toEqual([0, 1]);
    });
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

    test("closes several layers in one step back, top first, never more than are open", () => {
      const { backStack, history } = setup();
      const closed: string[] = [];

      backStack.push(() => closed.push("bottom"));
      backStack.push(() => closed.push("top"));
      backStack.back(3);
      backStack.push(vi.fn());
      expect([closed, history.depths]).toEqual([["top", "bottom"], [0, 1]]);
    });

    test("does nothing with no layer open", () => {
      const { backStack, history } = setup();
      const back = vi.spyOn(history, "back");

      backStack.back();
      expect(back).not.toHaveBeenCalled();
    });
  });
});
