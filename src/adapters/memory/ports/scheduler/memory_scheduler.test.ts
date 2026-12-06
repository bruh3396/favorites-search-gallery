import { describe, expect, test, vi } from "vitest";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { flushMicrotasks } from "@/testing/microtask_utilities";

describe("MemoryScheduler", () => {
  test("runs a task only once time reaches its delay", () => {
    const scheduler = new MemoryScheduler();
    const task = vi.fn();

    scheduler.schedule(task, 100);
    scheduler.advance(99);
    expect(task).not.toHaveBeenCalled();
    scheduler.advance(1);
    expect(task).toHaveBeenCalledOnce();
  });

  test("runs due tasks in the order they fall due", () => {
    const scheduler = new MemoryScheduler();
    const order: string[] = [];

    scheduler.schedule(() => order.push("late"), 200);
    scheduler.schedule(() => order.push("early"), 100);
    scheduler.advance(200);

    expect(order).toEqual(["early", "late"]);
  });

  test("runs tasks due at once in the order they were scheduled", () => {
    const scheduler = new MemoryScheduler();
    const order: string[] = [];

    scheduler.schedule(() => order.push("first"), 100);
    scheduler.schedule(() => order.push("second"), 100);
    scheduler.schedule(() => order.push("third"), 200);
    scheduler.advance(200);

    expect(order).toEqual(["first", "second", "third"]);
  });

  test("runs a task scheduled by another task when it falls due in the same advance", () => {
    const scheduler = new MemoryScheduler();
    const task = vi.fn();

    scheduler.schedule(() => scheduler.schedule(task, 50), 100);
    scheduler.advance(150);

    expect(task).toHaveBeenCalledOnce();
  });

  test("reads the time it was started at", () => {
    expect(new MemoryScheduler(1_000).now()).toBe(1_000);
  });

  test("moves now forward with each advance", () => {
    const scheduler = new MemoryScheduler(1_000);

    scheduler.advance(250);

    expect(scheduler.now()).toBe(1_250);
  });

  test("reads the due time inside a task it runs", () => {
    const scheduler = new MemoryScheduler();
    let seen: number | undefined;

    scheduler.schedule(() => {
      seen = scheduler.now();
    }, 100);
    scheduler.advance(300);

    expect(seen).toBe(100);
  });

  test("never runs a cancelled task", () => {
    const scheduler = new MemoryScheduler();
    const task = vi.fn();

    scheduler.schedule(task, 100)();
    scheduler.advance(100);

    expect(task).not.toHaveBeenCalled();
  });

  test("wakes a sleep only once time reaches its duration", async() => {
    const scheduler = new MemoryScheduler();
    const wake = vi.fn();

    scheduler.sleep(100).then(wake);
    scheduler.advance(99);
    await flushMicrotasks();
    expect(wake).not.toHaveBeenCalled();
    scheduler.advance(1);
    await flushMicrotasks();
    expect(wake).toHaveBeenCalledOnce();
  });

  test("rejects a sleep with the abort reason when its signal aborts", async() => {
    const scheduler = new MemoryScheduler();
    const abortController = new AbortController();
    const sleep = scheduler.sleep(100, abortController.signal);

    abortController.abort("cancelled");

    await expect(sleep).rejects.toBe("cancelled");
  });

  test("rejects a sleep at once when its signal already aborted", async() => {
    await expect(new MemoryScheduler().sleep(100, AbortSignal.abort("cancelled"))).rejects.toBe("cancelled");
  });

  test("resolves a paint wait without advancing time", async() => {
    await expect(new MemoryScheduler().waitForPaint()).resolves.toBeUndefined();
  });

  test("runs requested frames at the current time, once each", () => {
    const scheduler = new MemoryScheduler(100);
    const onFrame = vi.fn();

    scheduler.requestFrame(onFrame);
    scheduler.runFrame();
    scheduler.runFrame();
    expect(onFrame.mock.calls).toEqual([[100]]);
  });

  test("defers a frame requested during a frame to the next one", () => {
    const scheduler = new MemoryScheduler();
    const onFrame = vi.fn();

    scheduler.requestFrame(() => scheduler.requestFrame(onFrame));
    scheduler.runFrame();
    expect(onFrame).not.toHaveBeenCalled();
    scheduler.runFrame();
    expect(onFrame).toHaveBeenCalledOnce();
  });

  test("never runs a cancelled frame", () => {
    const scheduler = new MemoryScheduler();
    const onFrame = vi.fn();

    scheduler.requestFrame(onFrame)();
    scheduler.runFrame();
    expect(onFrame).not.toHaveBeenCalled();
  });
});
