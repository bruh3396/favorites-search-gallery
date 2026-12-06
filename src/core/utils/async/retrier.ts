import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";

export interface RetrierConfiguration {
  readonly maxAttempts: number;
}

export interface RetrierDependencies {
  scheduler: Scheduler;
  computeDelay: (failureCount: number) => number;
  isRetryable: (error: unknown) => boolean;
}

export class Retrier {
  constructor(
    private readonly configuration: RetrierConfiguration,
    private readonly dependencies: RetrierDependencies
  ) {}

  public retry<T>(task: () => Promise<T>): Promise<T> {
    return this.attempt(task, 1);
  }

  private async attempt<T>(task: () => Promise<T>, count: number): Promise<T> {
    try {
      return await task();
    } catch (error) {
      if (
        count >= this.configuration.maxAttempts ||
        !this.dependencies.isRetryable(error)
      ) {
        throw error;
      }

      await this.dependencies.scheduler.sleep(this.dependencies.computeDelay(count));
      return this.attempt(task, count + 1);
    }
  }
}
