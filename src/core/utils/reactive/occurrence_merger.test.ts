import { describe, expect, test, vi } from "vitest";
import { Emitter } from "@/core/utils/reactive/emitter";
import { mergeOccurrences } from "@/core/utils/reactive/occurrence_merger";

describe("mergeOccurrences", () => {
  test("passes on every value from each occurrence", () => {
    const [first, second] = [new Emitter<string>(), new Emitter<string>()];
    const listener = vi.fn();

    mergeOccurrences(first, second).on(listener);
    first.emit("a");
    second.emit("b");
    expect(listener.mock.calls).toEqual([["a"], ["b"]]);
  });

  test("stops listening to every occurrence once turned off", () => {
    const [first, second] = [new Emitter<string>(), new Emitter<string>()];
    const listener = vi.fn();

    mergeOccurrences(first, second).on(listener)();
    first.emit("a");
    second.emit("b");
    expect(listener).not.toHaveBeenCalled();
  });

  test("passes on only the first value from any occurrence when listened to once", () => {
    const [first, second] = [new Emitter<string>(), new Emitter<string>()];
    const listener = vi.fn();

    mergeOccurrences(first, second).once(listener);
    second.emit("b");
    first.emit("a");
    expect(listener.mock.calls).toEqual([["b"]]);
  });
});
