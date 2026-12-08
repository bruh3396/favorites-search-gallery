import { BulkDownloadReadyView, BulkDownloadReadyViewClass } from "@/core/features/bulk_download/view/bulk_download_ready_view";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import BULK_DOWNLOAD_READY_VIEW_CSS from "@/core/features/bulk_download/view/bulk_download_ready_view.css?inline";
import { BulkDownloadFilenameCategory } from "@/core/features/bulk_download/filename/bulk_download_filename_category";
import { BulkDownloadSummaryClass } from "@/core/features/bulk_download/view/bulk_download_summary";
import { BulkDownloadZipCapacity } from "@/core/features/bulk_download/zip/bulk_download_zip_capacity";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  element: HTMLElement;
  resultCount: Signal<number>;
  zipCapacityFiles: Signal<BulkDownloadZipCapacity>;
  filenameCategories: Signal<ReadonlySet<BulkDownloadFilenameCategory>>;
  filenamePreview: Signal<string>;
  onZipCapacityFilesChange: ReturnType<typeof vi.fn>;
  onFilenameCategoriesChange: ReturnType<typeof vi.fn>;
  onStart: ReturnType<typeof vi.fn>;
}

function setup(): Setup {
  const resultCount = new Signal(600);
  const zipCapacityFiles = new Signal<BulkDownloadZipCapacity>(250);
  const filenameCategories = new Signal<ReadonlySet<BulkDownloadFilenameCategory>>(new Set(["artist", "copyright"]));
  const filenamePreview = new Signal("artist_name pokemon - 123.jpg");
  const onZipCapacityFilesChange = vi.fn();
  const onFilenameCategoriesChange = vi.fn();
  const onStart = vi.fn();
  const { result: element } = render(document, () => (
    <BulkDownloadReadyView
      resultCount={resultCount}
      zipCapacityFiles={zipCapacityFiles}
      onZipCapacityFilesChange={onZipCapacityFilesChange}
      filenameCategories={filenameCategories}
      onFilenameCategoriesChange={onFilenameCategoriesChange}
      filenamePreview={filenamePreview}
      onStart={onStart}
    />
  ));
  return { element, resultCount, zipCapacityFiles, filenameCategories, filenamePreview, onZipCapacityFilesChange, onFilenameCategoriesChange, onStart };
}

function readSummary(element: HTMLElement): string[] {
  return [...element.querySelector(`.${BulkDownloadSummaryClass.root}`)!.children].map(child => child.textContent);
}

function findZipCapacityOptions(element: HTMLElement): HTMLButtonElement[] {
  return [...element.querySelectorAll<HTMLButtonElement>("[role=radio]")];
}

function findFilenameCategoryToggles(element: HTMLElement): HTMLButtonElement[] {
  return [...element.querySelectorAll<HTMLButtonElement>("[role=group] button")];
}

function readPressedLabels(toggles: HTMLButtonElement[]): string[] {
  return toggles.filter(toggle => toggle.getAttribute("aria-pressed") === "true").map(toggle => toggle.textContent);
}

describe("BulkDownloadReadyView", () => {
  test("shows the result count and the zips it needs", () => {
    const { element } = setup();

    expect(readSummary(element)).toEqual(["600", "3 zips"]);
  });

  test("names a single zip without a plural", () => {
    const { element, resultCount } = setup();

    resultCount.value = 250;
    expect(readSummary(element)).toEqual(["250", "1 zip"]);
  });

  test("recounts the zips when the zip size changes", () => {
    const { element, zipCapacityFiles } = setup();

    zipCapacityFiles.value = 100;
    expect(readSummary(element)[1]).toBe("6 zips");
  });

  test("checks the current zip size and reports a chosen one", () => {
    const { element, onZipCapacityFilesChange } = setup();
    const zipCapacityOptions = findZipCapacityOptions(element);

    const zipCapacityStates = zipCapacityOptions.map(option => [option.textContent, option.getAttribute("aria-checked")]);

    expect(zipCapacityStates).toEqual([["100", "false"], ["250", "true"], ["500", "false"]]);
    zipCapacityOptions[2].click();
    expect(onZipCapacityFilesChange).toHaveBeenLastCalledWith(500);
  });

  test("presses the chosen filename categories and follows changes", () => {
    const { element, filenameCategories } = setup();
    const filenameCategoryToggles = findFilenameCategoryToggles(element);

    expect(readPressedLabels(filenameCategoryToggles)).toEqual(["Artist", "Copyright"]);
    filenameCategories.value = new Set(["character"]);
    expect(readPressedLabels(filenameCategoryToggles)).toEqual(["Character"]);
  });

  test("reports an added filename category as a set", () => {
    const { element, onFilenameCategoriesChange } = setup();

    findFilenameCategoryToggles(element)[1].click();
    expect(onFilenameCategoriesChange).toHaveBeenLastCalledWith(new Set(["artist", "character", "copyright"]));
  });

  test("lets every filename category be turned off", () => {
    const { element, filenameCategories, onFilenameCategoriesChange } = setup();

    filenameCategories.value = new Set(["artist"]);
    findFilenameCategoryToggles(element)[0].click();
    expect(onFilenameCategoriesChange).toHaveBeenLastCalledWith(new Set());
  });

  test("shows the filename preview and follows it", () => {
    const { element, filenamePreview } = setup();

    expect(element.textContent).toContain("artist_name pokemon - 123.jpg");
    filenamePreview.value = "123.jpg";
    expect(element.textContent).toContain("123.jpg");
    expect(element.textContent).not.toContain("artist_name pokemon");
  });

  test("starts on Start", () => {
    const { element, onStart } = setup();
    const start = [...element.querySelectorAll("button")].find(button => button.textContent === "Start")!;

    start.click();
    expect(onStart).toHaveBeenCalledOnce();
  });

  test("styles every class it sets", () => {
    expectClassesStyled(BulkDownloadReadyViewClass, BULK_DOWNLOAD_READY_VIEW_CSS);
  });
});
