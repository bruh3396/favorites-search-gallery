import { describe, expect, test, vi } from "vitest";
import { MemoryHistory } from "@/adapters/memory/ports/history/memory_history";

describe("MemoryHistory", () => {
  test("starts at depth 0 and records each pushed depth", () => {
    const history = new MemoryHistory();

    history.push(1);
    history.push(2);
    expect(history.depths).toEqual([0, 1, 2]);
  });

  test("reports the depth it lands on when going back", () => {
    const history = new MemoryHistory();
    const onPop = vi.fn();

    history.observePops(onPop);
    history.push(1);
    history.push(2);
    history.back(2);
    expect([onPop.mock.calls, history.depths]).toEqual([[[0]], [0]]);
  });

  test("starts on the depths it was given", () => {
    expect(new MemoryHistory([0, 2]).readDepth()).toBe(2);
  });

  test("goes forward to the entries it went back from, reporting the depth it lands on", () => {
    const history = new MemoryHistory();
    const onPop = vi.fn();

    history.push(1);
    history.push(2);
    history.back(2);
    history.observePops(onPop);
    history.forward(1);
    expect([onPop.mock.calls, history.depths]).toEqual([[[1]], [0, 1]]);
  });

  test("drops the forward entries once a new one is pushed", () => {
    const history = new MemoryHistory();

    history.push(1);
    history.back(1);
    history.push(3);
    history.forward(1);
    expect(history.depths).toEqual([0, 3]);
  });

  test("stops reporting pops once unobserved", () => {
    const history = new MemoryHistory();
    const onPop = vi.fn();

    history.observePops(onPop)();
    history.push(1);
    history.back(1);
    expect(onPop).not.toHaveBeenCalled();
  });
});
