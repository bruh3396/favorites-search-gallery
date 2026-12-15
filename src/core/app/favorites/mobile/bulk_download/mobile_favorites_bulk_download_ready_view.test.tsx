import { MobileFavoritesBulkDownloadReadyView, MobileFavoritesBulkDownloadReadyViewProps } from "@/core/app/favorites/mobile/bulk_download/mobile_favorites_bulk_download_ready_view";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { BulkDownloadFilenameCategory } from "@/core/features/bulk_download/filename/bulk_download_filename_category";
import { Signal } from "@/core/utils/reactive/signal";

function renderReadyView(partialMobileFavoritesBulkDownloadReadyViewProps: Partial<MobileFavoritesBulkDownloadReadyViewProps> = {}): HTMLElement {
  return render(document, () => (
    <MobileFavoritesBulkDownloadReadyView
      query={new Signal("")}
      resultCount={new Signal(501)}
      zipCapacityFiles={new Signal(250)}
      openZipCapacityPicker={vi.fn()}
      filenameCategories={new Signal<ReadonlySet<BulkDownloadFilenameCategory>>(new Set(["artist", "character"]))}
      onFilenameCategoriesChange={vi.fn()}
      filenamePreview={new Signal("")}
      onStart={vi.fn()}
      {...partialMobileFavoritesBulkDownloadReadyViewProps}
    />
  )).result;
}

function findButton(readyView: HTMLElement, text: string): HTMLButtonElement {
  return [...readyView.querySelectorAll("button")].find(button => button.textContent!.startsWith(text) || button.getAttribute("aria-label") === text)!;
}

function readSection(readyView: HTMLElement, title: string): string {
  return [...readyView.querySelectorAll("section")].find(section => section.querySelector("h3")!.textContent === title)!.textContent;
}

describe("MobileFavoritesBulkDownloadReadyView", () => {
  test("sums up the search, its files and the zips they fill", () => {
    const readyView = renderReadyView({ query: new Signal("fox") });

    expect(readSection(readyView, "Summary")).toBe("SummarySearchfoxFiles501Zips3");
  });

  test("names an empty search All Favorites", () => {
    expect(readSection(renderReadyView(), "Summary")).toContain("SearchAll Favorites");
  });

  test("opens the zip capacity picker from Files per Zip", () => {
    const openZipCapacityPicker = vi.fn();

    findButton(renderReadyView({ openZipCapacityPicker }), "Files per Zip").click();
    expect(openZipCapacityPicker).toHaveBeenCalledOnce();
  });

  test.each([
    { label: "Artist", changed: ["character"] },
    { label: "Copyright", changed: ["artist", "character", "copyright"] }
  ])("toggles $label in the filename", ({ label, changed }) => {
    const onFilenameCategoriesChange = vi.fn<(filenameCategories: ReadonlySet<BulkDownloadFilenameCategory>) => void>();

    findButton(renderReadyView({ onFilenameCategoriesChange }), label).click();
    expect([...onFilenameCategoriesChange.mock.calls[0][0]].sort()).toEqual(changed);
  });

  test("starts a download of every result, but not of none", () => {
    const onStart = vi.fn();
    const resultCount = new Signal(1);
    const readyView = renderReadyView({ resultCount, onStart });
    const start = findButton(readyView, "Download");
    const labelForOne = start.textContent;

    start.click();
    resultCount.value = 0;
    expect([labelForOne, onStart.mock.calls.length, start.disabled]).toEqual(["Download 1 File", 1, true]);
  });
});
