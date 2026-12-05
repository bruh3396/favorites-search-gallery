import { describe, expect, test, vi } from "vitest";
import { TaskQueue } from "@/core/utils/async/task_queue";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface HeldTask<T> {
  task: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
}

function createHeldTask<T = void>(): HeldTask<T> {
  const { promise, resolve, reject } = Promise.withResolvers<T>();
  return { task: vi.fn(() => promise), resolve, reject };
}

function countStarts(heldTasks: readonly Pick<HeldTask<unknown>, "task">[]): number[] {
  return heldTasks.map(heldTask => vi.mocked(heldTask.task).mock.calls.length);
}

describe("TaskQueue", () => {
  describe("enqueue", () => {
    test("runs no more tasks at once than its concurrency, starting the next when one settles", async() => {
      const taskQueue = new TaskQueue({ concurrency: 2 });
      const heldTasks = [createHeldTask<string>(), createHeldTask<string>(), createHeldTask<string>()];
      const [first] = heldTasks;
      const firstResult = taskQueue.enqueue(first.task);

      taskQueue.enqueue(heldTasks[1].task);
      taskQueue.enqueue(heldTasks[2].task);
      expect(countStarts(heldTasks)).toEqual([1, 1, 0]);

      first.resolve("first");
      await expect(firstResult).resolves.toBe("first");
      await flushMicrotasks();
      expect(countStarts(heldTasks)).toEqual([1, 1, 1]);
    });

    test("starts waiting tasks in the order they were enqueued", async() => {
      const taskQueue = new TaskQueue({ concurrency: 1 });
      const heldTasks = [createHeldTask(), createHeldTask(), createHeldTask()];

      heldTasks.forEach(heldTask => taskQueue.enqueue(heldTask.task));
      heldTasks[0].resolve();
      await flushMicrotasks();
      expect(countStarts(heldTasks)).toEqual([1, 1, 0]);
    });

    test("passes on a task's failure and frees its slot", async() => {
      const taskQueue = new TaskQueue({ concurrency: 1 });
      const [failing, next] = [createHeldTask(), createHeldTask()];
      const failingResult = taskQueue.enqueue(failing.task);

      taskQueue.enqueue(next.task);
      failing.reject(new Error("failed"));
      await expect(failingResult).rejects.toThrow("failed");
      await flushMicrotasks();
      expect(next.task).toHaveBeenCalledOnce();
    });

    test("frees the slot of a task that throws before returning a promise", async() => {
      const taskQueue = new TaskQueue({ concurrency: 1 });
      const next = createHeldTask();
      const throwingResult = taskQueue.enqueue(() => {
        throw new Error("threw");
      });

      taskQueue.enqueue(next.task);
      await expect(throwingResult).rejects.toThrow("threw");
      await flushMicrotasks();
      expect(next.task).toHaveBeenCalledOnce();
    });

    test("rejects a task whose signal already aborted, without starting it or taking a slot", async() => {
      const taskQueue = new TaskQueue({ concurrency: 1 });
      const [cancelled, next] = [createHeldTask(), createHeldTask()];

      await expect(taskQueue.enqueue(cancelled.task, AbortSignal.abort(new Error("gone")))).rejects.toThrow("gone");
      taskQueue.enqueue(next.task);
      expect(countStarts([cancelled, next])).toEqual([0, 1]);
    });

    test("drops a waiting task when its signal aborts, which never starts", async() => {
      const taskQueue = new TaskQueue({ concurrency: 1 });
      const [running, cancelled, next] = [createHeldTask(), createHeldTask(), createHeldTask()];
      const controller = new AbortController();

      taskQueue.enqueue(running.task);
      const cancelledResult = taskQueue.enqueue(cancelled.task, controller.signal);

      taskQueue.enqueue(next.task);
      controller.abort(new Error("left"));
      await expect(cancelledResult).rejects.toThrow("left");
      running.resolve();
      await flushMicrotasks();
      expect(countStarts([cancelled, next])).toEqual([0, 1]);
    });

    test("leaves a started task to settle on its own when its signal aborts", async() => {
      const taskQueue = new TaskQueue({ concurrency: 1 });
      const [started, next] = [createHeldTask<string>(), createHeldTask()];
      const controller = new AbortController();
      const startedResult = taskQueue.enqueue(started.task, controller.signal);

      taskQueue.enqueue(next.task);
      controller.abort(new Error("left"));
      await flushMicrotasks();
      expect(next.task).not.toHaveBeenCalled();

      started.resolve("started");
      await expect(startedResult).resolves.toBe("started");
    });
  });

  describe("setBackgroundTasks", () => {
    test("runs background tasks in the given order, no more at once than its concurrency", () => {
      const taskQueue = new TaskQueue({ concurrency: 2 });
      const heldTasks = [createHeldTask(), createHeldTask(), createHeldTask()];

      taskQueue.setBackgroundTasks(new Map(heldTasks.map((heldTask, index) => [String(index), heldTask.task])));
      expect(countStarts(heldTasks)).toEqual([1, 1, 0]);
    });

    test("starts a waiting enqueued task before any waiting background task", async() => {
      const taskQueue = new TaskQueue({ concurrency: 1 });
      const [running, background, enqueued] = [createHeldTask(), createHeldTask(), createHeldTask()];

      taskQueue.enqueue(running.task);
      taskQueue.setBackgroundTasks(new Map([["background", background.task]]));
      taskQueue.enqueue(enqueued.task);
      running.resolve();
      await flushMicrotasks();
      expect(countStarts([background, enqueued])).toEqual([0, 1]);
    });

    test("drops waiting background tasks the new set leaves out, and lets running ones finish", async() => {
      const taskQueue = new TaskQueue({ concurrency: 1 });
      const [running, dropped, kept] = [createHeldTask(), createHeldTask(), createHeldTask()];

      taskQueue.setBackgroundTasks(new Map([["running", running.task], ["dropped", dropped.task]]));
      taskQueue.setBackgroundTasks(new Map([["kept", kept.task]]));
      running.resolve();
      await flushMicrotasks();
      expect(countStarts([running, dropped, kept])).toEqual([1, 0, 1]);
    });

    test("does not start a key again while it runs, but does once it has finished", async() => {
      const taskQueue = new TaskQueue({ concurrency: 2 });
      const [first, repeated, again] = [createHeldTask(), createHeldTask(), createHeldTask()];

      taskQueue.setBackgroundTasks(new Map([["a", first.task]]));
      taskQueue.setBackgroundTasks(new Map([["a", repeated.task]]));
      first.resolve();
      await flushMicrotasks();
      taskQueue.setBackgroundTasks(new Map([["a", again.task]]));
      expect(countStarts([first, repeated, again])).toEqual([1, 0, 1]);
    });

    test("frees the slot of a background task that fails", async() => {
      const taskQueue = new TaskQueue({ concurrency: 1 });
      const [failing, next] = [createHeldTask(), createHeldTask()];

      taskQueue.setBackgroundTasks(new Map([["failing", failing.task]]));
      taskQueue.enqueue(next.task);
      failing.reject(new Error("failed"));
      await flushMicrotasks();
      expect(next.task).toHaveBeenCalledOnce();
    });
  });
});
