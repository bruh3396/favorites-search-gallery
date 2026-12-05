import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { TaskQueue } from "@/core/utils/async/task_queue";

export interface RateLimiterConfiguration {
  readonly concurrency: number;
  readonly ratePerSecond: number;
}

export class RateLimiter {
  private readonly taskQueue: TaskQueue;
  private readonly interval: number;
  private nextStartAt = 0;

  constructor(configuration: RateLimiterConfiguration, private readonly scheduler: Scheduler) {
    this.taskQueue = new TaskQueue({ concurrency: configuration.concurrency });
    this.interval = 1_000 / configuration.ratePerSecond;
  }

  public run<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    return this.taskQueue.enqueue(async() => {
      await this.waitForTurn();
      signal?.throwIfAborted();
      return task();
    }, signal);
  }

  private waitForTurn(): Promise<void> {
    const now = this.scheduler.now();
    const startAt = Math.max(now, this.nextStartAt);

    this.nextStartAt = startAt + this.interval;
    return startAt === now ? Promise.resolve() : this.scheduler.sleep(startAt - now);
  }
}
