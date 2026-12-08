import { BulkDownloadSummary, BulkDownloadSummaryClass } from "@/core/features/bulk_download/view/bulk_download_summary";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import BULK_DOWNLOAD_SUMMARY_CSS from "@/core/features/bulk_download/view/bulk_download_summary.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("BulkDownloadSummary", () => {
  test("shows its two values and follows them", () => {
    const leading = new Signal("63%");
    const trailing = new Signal("~6m");
    const { result: element } = render(document, () => <BulkDownloadSummary leading={leading} trailing={trailing} />);
    const readValues = (): string[] => [...element.children].map(child => child.textContent);

    expect(readValues()).toEqual(["63%", "~6m"]);
    leading.value = "100%";
    trailing.value = "Done";
    expect(readValues()).toEqual(["100%", "Done"]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(BulkDownloadSummaryClass, BULK_DOWNLOAD_SUMMARY_CSS);
  });
});
