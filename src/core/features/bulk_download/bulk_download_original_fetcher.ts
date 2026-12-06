import { BulkDownloadFailureReason } from "@/core/features/bulk_download/bulk_download_failure_reason";
import { Media } from "@/core/domain/media/media";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { RequestError } from "@/core/utils/error/request_error";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";

export interface BulkDownloadOriginalFetcherConfiguration {
  readonly maxAttempts: number;
  readonly attemptTimeout: number;
  readonly rateLimitCooldown: number;
}

export interface BulkDownloadOriginalFetcherDependencies {
  remoteMedia: Pick<RemoteMedia, "fetchOriginal">;
  scheduler: Pick<Scheduler, "now" | "schedule" | "sleep">;
  computeBackoffDelay: (failureCount: number) => number;
}

interface AttemptFailure {
  readonly bulkDownloadFailureReason: BulkDownloadFailureReason;
  readonly retry: "backoff" | "cooldown" | "none";
}

const TOO_MANY_REQUESTS = 429;
const FIRST_SERVER_ERROR_STATUS = 500;
const ATTEMPT_TIMEOUT = Symbol("attempt timeout");

export class BulkDownloadOriginalFetcher {
  private cooldownEndsAt = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly configuration: BulkDownloadOriginalFetcherConfiguration,
    private readonly dependencies: BulkDownloadOriginalFetcherDependencies
  ) { }

  public fetch(media: Media, signal: AbortSignal): Promise<File | BulkDownloadFailureReason> {
    return this.fetchWithRetries(media, signal, 1);
  }

  private async fetchWithRetries(media: Media, signal: AbortSignal, attempt: number): Promise<File | BulkDownloadFailureReason> {
    await this.waitOutCooldown(signal);
    const fetched = await this.fetchOnce(media, signal);

    if (fetched instanceof File) {
      return fetched;
    }

    if (fetched.retry === "cooldown") {
      this.startCooldown();
    }

    if (fetched.retry === "none" || attempt >= this.configuration.maxAttempts) {
      return fetched.bulkDownloadFailureReason;
    }

    if (fetched.retry === "backoff") {
      await this.dependencies.scheduler.sleep(this.dependencies.computeBackoffDelay(attempt), signal);
    }
    return this.fetchWithRetries(media, signal, attempt + 1);
  }

  private async fetchOnce(media: Media, signal: AbortSignal): Promise<File | AttemptFailure> {
    signal.throwIfAborted();
    const attemptController = new AbortController();
    const abortAttempt = (): void => attemptController.abort(signal.reason);
    const cancelTimeout = this.dependencies.scheduler.schedule(() => attemptController.abort(ATTEMPT_TIMEOUT), this.configuration.attemptTimeout);

    signal.addEventListener("abort", abortAttempt, { once: true });

    try {
      return await this.dependencies.remoteMedia.fetchOriginal(media, attemptController.signal);
    } catch (error) {
      signal.throwIfAborted();
      return attemptController.signal.reason === ATTEMPT_TIMEOUT ? { bulkDownloadFailureReason: "timeout", retry: "backoff" } : classifyAttemptError(error);
    } finally {
      cancelTimeout();
      signal.removeEventListener("abort", abortAttempt);
    }
  }

  private async waitOutCooldown(signal: AbortSignal): Promise<void> {
    const { scheduler } = this.dependencies;

    for (let remaining = this.cooldownEndsAt - scheduler.now(); remaining > 0; remaining = this.cooldownEndsAt - scheduler.now()) {
      await scheduler.sleep(remaining, signal);
    }
  }

  private startCooldown(): void {
    const now = this.dependencies.scheduler.now();

    if (now < this.cooldownEndsAt) {
      return;
    }
    this.cooldownEndsAt = now + this.configuration.rateLimitCooldown;
  }
}

function classifyAttemptError(error: unknown): AttemptFailure {
  if (!(error instanceof RequestError) || error.status === undefined) {
    return { bulkDownloadFailureReason: "network", retry: "backoff" };
  }

  if (error.status === TOO_MANY_REQUESTS) {
    return { bulkDownloadFailureReason: "server", retry: "cooldown" };
  }
  return { bulkDownloadFailureReason: "server", retry: error.status >= FIRST_SERVER_ERROR_STATUS ? "backoff" : "none" };
}
