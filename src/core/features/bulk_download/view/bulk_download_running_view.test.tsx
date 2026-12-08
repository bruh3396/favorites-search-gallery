import { BulkDownloadRunningView, BulkDownloadRunningViewClass } from "@/core/features/bulk_download/view/bulk_download_running_view";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import BULK_DOWNLOAD_RUNNING_VIEW_CSS from "@/core/features/bulk_download/view/bulk_download_running_view.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  element: HTMLElement;
  summary: HTMLElement;
  itemsPerCell: Signal<number>;
  mosaic: HTMLElement;
  onCancel: ReturnType<typeof vi.fn>;
}

function setup(): Setup {
  const summary = document.createElement("div");
  const itemsPerCell = new Signal(1);
  const mosaic = document.createElement("canvas");
  const onCancel = vi.fn();
  const { result: element } = render(document, () => (
    <BulkDownloadRunningView summary={summary} itemsPerCell={itemsPerCell} mosaic={mosaic} onCancel={onCancel} />
  ));
  return { element, summary, itemsPerCell, mosaic, onCancel };
}

describe("BulkDownloadRunningView", () => {
  test("shows the summary it is given", () => {
    const { element, summary } = setup();

    expect(element.contains(summary)).toBe(true);
  });

  test("shows the mosaic it is given", () => {
    const { element, mosaic } = setup();

    expect(element.contains(mosaic)).toBe(true);
  });

  test("says how many posts a cell stands for", () => {
    const { element, itemsPerCell } = setup();

    expect(element.textContent).toContain("1 cell = 1 post");
    expect(element.textContent).not.toContain("1 cell = 1 posts");
    itemsPerCell.value = 3;
    expect(element.textContent).toContain("1 cell = 3 posts");
  });

  test("cancels on Cancel", () => {
    const { element, onCancel } = setup();
    const cancel = [...element.querySelectorAll("button")].find(button => button.textContent === "Cancel")!;

    cancel.click();
    expect(onCancel).toHaveBeenCalledOnce();
  });

  test("styles every class it sets", () => {
    expectClassesStyled(BulkDownloadRunningViewClass, BULK_DOWNLOAD_RUNNING_VIEW_CSS);
  });
});
