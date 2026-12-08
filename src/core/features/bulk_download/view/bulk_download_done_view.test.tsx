import { BulkDownloadDoneView, BulkDownloadDoneViewClass, BulkDownloadDoneViewProps } from "@/core/features/bulk_download/view/bulk_download_done_view";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import BULK_DOWNLOAD_DONE_VIEW_CSS from "@/core/features/bulk_download/view/bulk_download_done_view.css?inline";
import { BulkDownloadSummaryClass } from "@/core/features/bulk_download/view/bulk_download_summary";
import { expectClassesStyled } from "@/testing/css_utilities";

function renderBulkDownloadDoneView(
  percent: number,
  phase: BulkDownloadDoneViewProps["phase"],
  { failureReport = document.createElement("div"), onRestart = vi.fn() } = {}
): HTMLElement {
  return render(document, () => <BulkDownloadDoneView percent={percent} phase={phase} failureReport={failureReport} onRestart={onRestart} />).result;
}

function readSummary(element: HTMLElement): string[] {
  return [...element.querySelector(`.${BulkDownloadSummaryClass.root}`)!.children].map(child => child.textContent);
}

describe("BulkDownloadDoneView", () => {
  test("shows a completed download as done", () => {
    expect(readSummary(renderBulkDownloadDoneView(100, "completed"))).toEqual(["100%", "Done"]);
  });

  test("shows a cancelled download with the percent it reached", () => {
    expect(readSummary(renderBulkDownloadDoneView(40, "cancelled"))).toEqual(["40%", "Cancelled"]);
  });

  test("shows the failure report it is given", () => {
    const failureReport = document.createElement("div");

    expect(renderBulkDownloadDoneView(100, "completed", { failureReport }).contains(failureReport)).toBe(true);
  });

  test("restarts on Restart", () => {
    const onRestart = vi.fn();
    const element = renderBulkDownloadDoneView(100, "completed", { onRestart });

    [...element.querySelectorAll("button")].find(button => button.textContent === "Restart")!.click();
    expect(onRestart).toHaveBeenCalledOnce();
  });

  test("styles every class it sets", () => {
    expectClassesStyled(BulkDownloadDoneViewClass, BULK_DOWNLOAD_DONE_VIEW_CSS);
  });
});
