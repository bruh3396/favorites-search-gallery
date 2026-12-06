import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { TaskQueue } from "@/core/utils/async/task_queue";

export interface Rule34CdnPreviewAspectRatioProberConfiguration {
  readonly concurrency: number;
  readonly timeout: number;
}

export const DEFAULT_RULE34_CDN_PREVIEW_ASPECT_RATIO_PROBER_CONFIGURATION: Rule34CdnPreviewAspectRatioProberConfiguration = {
  concurrency: 32,
  timeout: 1_000
};

export interface Rule34CdnPreviewAspectRatioProberDependencies {
  scheduler: Pick<Scheduler, "schedule">;
  loadImageElement: (url: string, signal?: AbortSignal) => Promise<HTMLImageElement>;
}

export class Rule34CdnPreviewAspectRatioProber {
  private readonly taskQueue: TaskQueue;

  constructor(
    private readonly configuration: Rule34CdnPreviewAspectRatioProberConfiguration,
    private readonly dependencies: Rule34CdnPreviewAspectRatioProberDependencies
  ) {
    this.taskQueue = new TaskQueue({ concurrency: configuration.concurrency });
  }

  public probe(url: string): Promise<number> {
    return this.taskQueue.enqueue(() => this.measure(url));
  }

  private async measure(url: string): Promise<number> {
    const controller = new AbortController();
    const cancelTimeout = this.dependencies.scheduler.schedule(() => controller.abort(), this.configuration.timeout);

    try {
      const { naturalWidth, naturalHeight } = await this.dependencies.loadImageElement(url, controller.signal);

      if (naturalWidth <= 0 || naturalHeight <= 0) {
        throw new Error(`Preview has no size: ${url}`);
      }
      return naturalWidth / naturalHeight;
    } finally {
      cancelTimeout();
    }
  }
}
