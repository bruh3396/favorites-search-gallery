import { DEFAULT_RULE34_CDN_PREVIEW_ASPECT_RATIO_PROBER_CONFIGURATION, Rule34CdnPreviewAspectRatioProber } from "@/adapters/rule34_cdn/client/rule34_cdn_preview_aspect_ratio_prober";
import { describe, expect, test } from "vitest";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { flushMicrotasks } from "@/testing/microtask_utilities";

const PREVIEW_URL = "https://wimg.rule34.xxx/thumbnails/1234/thumbnail_a1b2c3.jpg";

interface Setup {
  rule34CdnPreviewAspectRatioProber: Rule34CdnPreviewAspectRatioProber;
  scheduler: MemoryScheduler;
  signals: AbortSignal[];
}

function setup(loadImageElement: (url: string, signal: AbortSignal) => Promise<HTMLImageElement>): Setup {
  const scheduler = new MemoryScheduler();
  const signals: AbortSignal[] = [];
  const rule34CdnPreviewAspectRatioProber = new Rule34CdnPreviewAspectRatioProber(DEFAULT_RULE34_CDN_PREVIEW_ASPECT_RATIO_PROBER_CONFIGURATION, {
    scheduler,
    loadImageElement: (url, signal): Promise<HTMLImageElement> => {
      signals.push(signal as AbortSignal);
      return loadImageElement(url, signal as AbortSignal);
    }
  });
  return { rule34CdnPreviewAspectRatioProber, scheduler, signals };
}

function sizedImage(naturalWidth: number, naturalHeight: number): Promise<HTMLImageElement> {
  return Promise.resolve({ naturalWidth, naturalHeight } as HTMLImageElement);
}

describe("Rule34CdnPreviewAspectRatioProber", () => {
  describe("probe", () => {
    test("reads a preview's aspect ratio from its natural size", async() => {
      const { rule34CdnPreviewAspectRatioProber } = setup(() => sizedImage(200, 100));

      expect(await rule34CdnPreviewAspectRatioProber.probe(PREVIEW_URL)).toBe(2);
    });

    test("rejects a preview with no size", async() => {
      const { rule34CdnPreviewAspectRatioProber } = setup(() => sizedImage(0, 100));

      await expect(rule34CdnPreviewAspectRatioProber.probe(PREVIEW_URL)).rejects.toThrow(`Preview has no size: ${PREVIEW_URL}`);
    });

    test("aborts a load that outlasts the timeout", async() => {
      const { rule34CdnPreviewAspectRatioProber, scheduler, signals } = setup((_url, signal) => new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(new Error("aborted")));
      }));
      const pending = rule34CdnPreviewAspectRatioProber.probe(PREVIEW_URL);

      pending.catch(() => { });
      await flushMicrotasks();
      scheduler.advance(DEFAULT_RULE34_CDN_PREVIEW_ASPECT_RATIO_PROBER_CONFIGURATION.timeout);

      await expect(pending).rejects.toThrow("aborted");
      expect(signals[0]?.aborted).toBe(true);
    });

    test("leaves a load that finishes in time unaborted", async() => {
      const { rule34CdnPreviewAspectRatioProber, scheduler, signals } = setup(() => sizedImage(100, 100));

      await rule34CdnPreviewAspectRatioProber.probe(PREVIEW_URL);
      scheduler.advance(DEFAULT_RULE34_CDN_PREVIEW_ASPECT_RATIO_PROBER_CONFIGURATION.timeout);

      expect(signals[0]?.aborted).toBe(false);
    });
  });
});
