import { describe, expect, test, vi } from "vitest";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { Retrier } from "@/core/utils/async/retrier";
import { advanceAndSettle } from "@/testing/microtask_utilities";

function createRetrier(scheduler: MemoryScheduler, isRetryable: (error: unknown) => boolean = () => true): Retrier {
  return new Retrier(
    { maxAttempts: 3 },
    { scheduler, computeDelay: failureCount => failureCount * 100, isRetryable }
  );
}

describe("Retrier", () => {
  describe("retry", () => {
    test("resolves with the first success", async() => {
      const scheduler = new MemoryScheduler();
      const task = vi.fn().mockRejectedValueOnce(new Error("flaky")).mockResolvedValueOnce("done");
      const retried = createRetrier(scheduler).retry(task);

      await advanceAndSettle(scheduler, 1_000);
      expect(await retried).toBe("done");
      expect(task).toHaveBeenCalledTimes(2);
    });

    test("rejects with the last failure once attempts run out", async() => {
      const scheduler = new MemoryScheduler();
      const task = vi.fn(() => Promise.reject(new Error("down")));
      const retried = createRetrier(scheduler).retry(task);

      retried.catch(() => {});
      await advanceAndSettle(scheduler, 1_000);
      await expect(retried).rejects.toThrow("down");
      expect(task).toHaveBeenCalledTimes(3);
    });

    test("rejects at once on a failure that isn't retryable", async() => {
      const scheduler = new MemoryScheduler();
      const task = vi.fn(() => Promise.reject(new Error("fatal")));
      const retried = createRetrier(scheduler, () => false).retry(task);

      retried.catch(() => {});
      await advanceAndSettle(scheduler, 1_000);
      await expect(retried).rejects.toThrow("fatal");
      expect(task).toHaveBeenCalledOnce();
    });

    test("waits the delay computed for each failure", async() => {
      const scheduler = new MemoryScheduler();
      const task = vi.fn(() => Promise.reject(new Error("down")));

      createRetrier(scheduler).retry(task).catch(() => {});
      await advanceAndSettle(scheduler, 100);
      expect(task).toHaveBeenCalledTimes(2);
      await advanceAndSettle(scheduler, 190);
      expect(task).toHaveBeenCalledTimes(2);
      await advanceAndSettle(scheduler, 10);
      expect(task).toHaveBeenCalledTimes(3);
    });
  });
});
