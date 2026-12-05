import { doNothing } from "@/core/utils/function/function_utilities";

export interface TaskQueueConfiguration {
  readonly concurrency: number;
}

export class TaskQueue {
  private readonly waitingTasks = new Set<() => void>();
  private waitingBackgroundTasks: Map<string, () => Promise<unknown>> = new Map();
  private readonly runningBackgroundKeys = new Set<string>();
  private runningCount = 0;

  constructor(private readonly configuration: TaskQueueConfiguration) { }

  public enqueue<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    if (signal?.aborted === true) {
      return Promise.reject(signal.reason);
    }
    return new Promise((resolve, reject) => {
      const startTask = (): void => {
        signal?.removeEventListener("abort", onAbort);
        this.runInSlot(task).then(resolve, reject);
      };
      const onAbort = (): void => {
        this.waitingTasks.delete(startTask);
        reject(signal?.reason);
      };

      this.waitingTasks.add(startTask);
      signal?.addEventListener("abort", onAbort, { once: true });
      this.fillSlots();
    });
  }

  public setBackgroundTasks(backgroundTasks: ReadonlyMap<string, () => Promise<unknown>>): void {
    this.waitingBackgroundTasks = new Map([...backgroundTasks].filter(([key]) => !this.runningBackgroundKeys.has(key)));
    this.fillSlots();
  }

  private fillSlots(): void {
    while (this.runningCount < this.configuration.concurrency) {
      const [startTask] = this.waitingTasks;

      if (startTask !== undefined) {
        this.waitingTasks.delete(startTask);
        startTask();
        continue;
      }
      const [nextBackgroundTask] = this.waitingBackgroundTasks;

      if (nextBackgroundTask === undefined) {
        return;
      }
      this.startBackgroundTask(...nextBackgroundTask);
    }
  }

  private startBackgroundTask(key: string, backgroundTask: () => Promise<unknown>): void {
    this.waitingBackgroundTasks.delete(key);
    this.runningBackgroundKeys.add(key);
    this.runInSlot(async() => {
      try {
        await backgroundTask();
      } finally {
        this.runningBackgroundKeys.delete(key);
      }
    }).catch(doNothing);
  }

  private async runInSlot<T>(task: () => Promise<T>): Promise<T> {
    this.runningCount += 1;

    try {
      return await task();
    } finally {
      this.runningCount -= 1;
      this.fillSlots();
    }
  }
}
