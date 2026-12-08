import { BulkDownloadFailureReport, BulkDownloadFailureReportClass } from "@/core/features/bulk_download/view/bulk_download_failure_report";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import BULK_DOWNLOAD_FAILURE_REPORT_CSS from "@/core/features/bulk_download/view/bulk_download_failure_report.css?inline";
import { BulkDownloadFailure } from "@/core/features/bulk_download/tracker/bulk_download_failure";
import { BulkDownloadFailureReason } from "@/core/features/bulk_download/tracker/bulk_download_failure_reason";
import { createTaggedMediaItem } from "@/core/features/bulk_download/testing/tagged_media_item";
import { expectClassesStyled } from "@/testing/css_utilities";

function createBulkDownloadFailures(...bulkDownloadFailureReasons: BulkDownloadFailureReason[]): BulkDownloadFailure[] {
  return bulkDownloadFailureReasons.map((bulkDownloadFailureReason, index) => ({
    taggedMediaItem: createTaggedMediaItem({ id: String(index) }),
    reason: bulkDownloadFailureReason
  }));
}

function renderBulkDownloadFailureReport(
  bulkDownloadFailures: readonly BulkDownloadFailure[],
  { onRetry = vi.fn(), onSearch = vi.fn() } = {}
): HTMLElement {
  return render(document, () => (
    <BulkDownloadFailureReport bulkDownloadFailures={bulkDownloadFailures} onRetry={onRetry} onSearch={onSearch} />
  )).result;
}

function findButton(element: HTMLElement, label: string): HTMLButtonElement | undefined {
  return [...element.querySelectorAll("button")].find(button => button.textContent === label);
}

describe("BulkDownloadFailureReport", () => {
  test("says there were no failures, with nothing to retry", () => {
    const element = renderBulkDownloadFailureReport([]);

    expect(element.textContent).toBe("No failures");
    expect(element.querySelectorAll("button")).toHaveLength(0);
  });

  test("counts each reason present, in a fixed order", () => {
    const element = renderBulkDownloadFailureReport(createBulkDownloadFailures("timeout", "network", "timeout"));
    const counts = element.querySelector(`.${BulkDownloadFailureReportClass.counts}`)!;

    expect([...counts.children].map(child => child.textContent)).toEqual(["Network 1", "Timeout 2"]);
  });

  test("heads the report with how many failed", () => {
    const element = renderBulkDownloadFailureReport(createBulkDownloadFailures("timeout", "network", "timeout"));

    expect(element.querySelector(`.${BulkDownloadFailureReportClass.title}`)!.textContent).toBe("3 failed");
  });

  test("splits the bar by reason, sized by count", () => {
    const element = renderBulkDownloadFailureReport(createBulkDownloadFailures("timeout", "network", "timeout"));
    const segments = [...element.querySelectorAll<HTMLElement>(`.${BulkDownloadFailureReportClass.segment}`)];

    expect(segments.map(segment => [segment.dataset.reason, segment.style.flexGrow])).toEqual([["network", "1"], ["timeout", "2"]]);
  });

  test("retries every failure on Retry", () => {
    const onRetry = vi.fn();
    const element = renderBulkDownloadFailureReport(createBulkDownloadFailures("server", "unexpected"), { onRetry });

    findButton(element, "Retry 2")!.click();
    expect(onRetry).toHaveBeenCalledOnce();
  });

  test("searches the failures on Search Failures", () => {
    const onSearch = vi.fn();
    const element = renderBulkDownloadFailureReport(createBulkDownloadFailures("network"), { onSearch });

    findButton(element, "Search Failures")!.click();
    expect(onSearch).toHaveBeenCalledOnce();
  });

  test("styles every class it sets", () => {
    expectClassesStyled(BulkDownloadFailureReportClass, BULK_DOWNLOAD_FAILURE_REPORT_CSS);
  });
});
