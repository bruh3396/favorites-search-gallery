import { describe, expect, onTestFinished, test, vi } from "vitest";

describe("decoding_worker", () => {
  test("listens for decode requests on its own scope", async() => {
    const addEventListener = vi.fn();

    vi.stubGlobal("self", { addEventListener, postMessage: vi.fn() });
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    vi.resetModules();
    await import("@/adapters/browser/image/decoding_worker");
    expect(addEventListener).toHaveBeenCalledExactlyOnceWith("message", expect.any(Function));
  });
});
