import { describe, expect, test } from "vitest";
import { UndoStack } from "@/core/utils/collection/undo_stack";
import { effect } from "@/core/utils/reactive/signal";

describe("UndoStack", () => {
  test("returns the states last pushed first", () => {
    const undoStack = new UndoStack<string>();

    undoStack.push("first");
    undoStack.push("second");
    expect([undoStack.pop(), undoStack.pop()]).toEqual(["second", "first"]);
  });

  test("returns nothing once empty", () => {
    const undoStack = new UndoStack<string>();

    undoStack.push("first");
    undoStack.pop();
    expect(undoStack.pop()).toBeUndefined();
  });

  test("unwinds to the first state pushed, emptying itself", () => {
    const undoStack = new UndoStack<string>();

    undoStack.push("first");
    undoStack.push("second");
    undoStack.push("third");
    expect([undoStack.unwind(), undoStack.size.peek(), undoStack.unwind()]).toEqual(["first", 0, undefined]);
  });

  test("counts its states as they change, unchanged by popping when empty", () => {
    const undoStack = new UndoStack<string>();
    const sizes: number[] = [];

    effect(() => sizes.push(undoStack.size.value));
    undoStack.push("first");
    undoStack.push("second");
    undoStack.pop();
    undoStack.pop();
    undoStack.pop();
    expect(sizes).toEqual([0, 1, 2, 1, 0]);
  });
});
