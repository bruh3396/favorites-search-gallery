import { afterEach, describe, expect, test, vi } from "vitest";
import { BrowserHistory } from "@/adapters/browser/ports/history/browser_history";

describe("BrowserHistory", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("reads the depth of the current entry, 0 for one it didn't push", () => {
    const state = vi.spyOn(history, "state", "get").mockReturnValueOnce({ depth: 2 }).mockReturnValueOnce(null);
    const browserHistory = new BrowserHistory();

    expect([browserHistory.readDepth(), browserHistory.readDepth(), state.mock.calls.length]).toEqual([2, 0, 2]);
  });

  test("pushes an entry holding its depth", () => {
    const pushState = vi.spyOn(history, "pushState").mockImplementation(() => undefined);

    new BrowserHistory().push(2);
    expect(pushState).toHaveBeenCalledWith({ depth: 2 }, "");
  });

  test("goes back the given number of entries", () => {
    const go = vi.spyOn(history, "go").mockImplementation(() => undefined);

    new BrowserHistory().back(2);
    expect(go).toHaveBeenCalledWith(-2);
  });

  test("stops using history once pushing has failed, so going back can't leave the page", () => {
    const pushState = vi.spyOn(history, "pushState").mockImplementation(() => {
      throw new Error("blocked");
    });
    const go = vi.spyOn(history, "go").mockImplementation(() => undefined);
    const browserHistory = new BrowserHistory();

    browserHistory.push(1);
    browserHistory.push(2);
    browserHistory.back(1);
    expect([pushState.mock.calls.length, go.mock.calls.length]).toEqual([1, 0]);
  });

  test("reports the depth of the entry each pop lands on, 0 for one it didn't push", () => {
    const onPop = vi.fn();
    const stopObserving = new BrowserHistory().observePops(onPop);

    dispatchEvent(new PopStateEvent("popstate", { state: { depth: 1 } }));
    dispatchEvent(new PopStateEvent("popstate", { state: null }));
    stopObserving();
    dispatchEvent(new PopStateEvent("popstate", { state: { depth: 3 } }));
    expect(onPop.mock.calls).toEqual([[1], [0]]);
  });
});
