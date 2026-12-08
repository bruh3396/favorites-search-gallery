import { describe, expect, test, vi } from "vitest";
import { BulkDownloadFailureReason } from "@/core/features/bulk_download/tracker/bulk_download_failure_reason";
import { BulkDownloadOriginalFetcher } from "@/core/features/bulk_download/bulk_download_original_fetcher";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { NO_MEDIA } from "@/core/domain/media/media";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { RequestError } from "@/core/utils/error/request_error";
import { advanceAndSettle } from "@/testing/microtask_utilities";

type FetchOriginal = RemoteMedia["fetchOriginal"];

const ATTEMPT_TIMEOUT = 100;
const RATE_LIMIT_COOLDOWN = 5_000;
const BACKOFF_DELAY = 1_000;

function hang(_media: unknown, signal?: AbortSignal): Promise<File> {
  return new Promise((_resolve, reject) => {
    signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
  });
}

function succeed(): Promise<File> {
  return Promise.resolve(new File(["bytes"], "abc.jpg", { type: "image/jpeg" }));
}

function failWithStatus(status: number): () => Promise<File> {
  return () => Promise.reject(new RequestError("http", { status }));
}

function failWithNetworkError(): Promise<File> {
  return Promise.reject(new RequestError("network"));
}

function createBulkDownloadOriginalFetcher(scheduler: MemoryScheduler, fetchOriginal: FetchOriginal): BulkDownloadOriginalFetcher {
  return new BulkDownloadOriginalFetcher(
    {
      maxAttempts: 3,
      attemptTimeout: ATTEMPT_TIMEOUT,
      rateLimitCooldown: RATE_LIMIT_COOLDOWN
    },
    {
      remoteMedia: { fetchOriginal },
      scheduler,
      computeBackoffDelay: () => BACKOFF_DELAY
    }
  );
}

async function fetchSettled(fetchOriginal: FetchOriginal, duration = 10_000): Promise<File | BulkDownloadFailureReason> {
  const scheduler = new MemoryScheduler();
  const fetched = createBulkDownloadOriginalFetcher(scheduler, fetchOriginal).fetch(NO_MEDIA, new AbortController().signal);

  await advanceAndSettle(scheduler, duration);
  return fetched;
}

describe("BulkDownloadOriginalFetcher", () => {
  describe("fetch", () => {
    test("returns the fetched file", async() => {
      const fetched = await fetchSettled(succeed);

      expect(fetched).toBeInstanceOf(File);
      expect((fetched as File).name).toBe("abc.jpg");
    });

    test("retries a network error after backing off", async() => {
      const fetchOriginal = vi.fn<FetchOriginal>().mockImplementationOnce(failWithNetworkError).mockImplementationOnce(succeed);

      expect(await fetchSettled(fetchOriginal)).toBeInstanceOf(File);
      expect(fetchOriginal).toHaveBeenCalledTimes(2);
    });

    test("gives up with the last reason once its attempts run out", async() => {
      const fetchOriginal = vi.fn<FetchOriginal>(failWithStatus(503));

      expect(await fetchSettled(fetchOriginal)).toBe("server");
      expect(fetchOriginal).toHaveBeenCalledTimes(3);
    });

    test("reports a network failure", async() => {
      expect(await fetchSettled(failWithNetworkError)).toBe("network");
    });

    test("fails at once on a client error other than 429", async() => {
      const fetchOriginal = vi.fn<FetchOriginal>(failWithStatus(404));

      expect(await fetchSettled(fetchOriginal)).toBe("server");
      expect(fetchOriginal).toHaveBeenCalledOnce();
    });

    test("times out an attempt that takes too long", async() => {
      const fetchOriginal = vi.fn<FetchOriginal>(hang);

      expect(await fetchSettled(fetchOriginal)).toBe("timeout");
      expect(fetchOriginal).toHaveBeenCalledTimes(3);
    });

    test("rejects with the cancel reason when cancelled", async() => {
      const scheduler = new MemoryScheduler();
      const abortController = new AbortController();
      const fetched = createBulkDownloadOriginalFetcher(scheduler, hang).fetch(NO_MEDIA, abortController.signal);

      abortController.abort("cancelled");

      await expect(fetched).rejects.toBe("cancelled");
    });

    test("aborts an attempt in flight when cancelled", async() => {
      const scheduler = new MemoryScheduler();
      const abortController = new AbortController();
      const fetchOriginal = vi.fn<FetchOriginal>(hang);
      const fetched = createBulkDownloadOriginalFetcher(scheduler, fetchOriginal).fetch(NO_MEDIA, abortController.signal);

      await advanceAndSettle(scheduler, 10);
      abortController.abort("cancelled");

      await expect(fetched).rejects.toBe("cancelled");
      expect(fetchOriginal.mock.calls[0][1]?.aborted).toBe(true);
    });

    test("rejects at once when cancelled during a backoff", async() => {
      const scheduler = new MemoryScheduler();
      const abortController = new AbortController();
      const fetched = createBulkDownloadOriginalFetcher(scheduler, failWithNetworkError).fetch(NO_MEDIA, abortController.signal);

      await advanceAndSettle(scheduler, 10);
      abortController.abort("cancelled");

      await expect(fetched).rejects.toBe("cancelled");
    });

    test("holds every fetch through a cooldown after a 429", async() => {
      const scheduler = new MemoryScheduler();
      const fetchOriginal = vi.fn<FetchOriginal>().mockImplementationOnce(failWithStatus(429)).mockImplementation(succeed);
      const bulkDownloadOriginalFetcher = createBulkDownloadOriginalFetcher(scheduler, fetchOriginal);
      const fetched = bulkDownloadOriginalFetcher.fetch(NO_MEDIA, new AbortController().signal);

      await advanceAndSettle(scheduler, 10);
      const otherFetched = bulkDownloadOriginalFetcher.fetch(NO_MEDIA, new AbortController().signal);

      await advanceAndSettle(scheduler, 10);
      expect(fetchOriginal).toHaveBeenCalledOnce();

      await advanceAndSettle(scheduler, RATE_LIMIT_COOLDOWN);
      expect(await fetched).toBeInstanceOf(File);
      expect(await otherFetched).toBeInstanceOf(File);
    });

    test("keeps the running cooldown when another 429 lands during it", async() => {
      const scheduler = new MemoryScheduler();
      const lateFailWithStatus429 = (): Promise<File> => new Promise((_resolve, reject) => {
        scheduler.schedule(() => reject(new RequestError("http", { status: 429 })), ATTEMPT_TIMEOUT / 2);
      });
      const fetchOriginal = vi.fn<FetchOriginal>()
        .mockImplementationOnce(failWithStatus(429))
        .mockImplementationOnce(lateFailWithStatus429)
        .mockImplementation(succeed);
      const bulkDownloadOriginalFetcher = createBulkDownloadOriginalFetcher(scheduler, fetchOriginal);
      const fetched = bulkDownloadOriginalFetcher.fetch(NO_MEDIA, new AbortController().signal);
      const otherFetched = bulkDownloadOriginalFetcher.fetch(NO_MEDIA, new AbortController().signal);

      await advanceAndSettle(scheduler, RATE_LIMIT_COOLDOWN);

      expect(fetchOriginal).toHaveBeenCalledTimes(4);
      expect(await fetched).toBeInstanceOf(File);
      expect(await otherFetched).toBeInstanceOf(File);
    });
  });
});
