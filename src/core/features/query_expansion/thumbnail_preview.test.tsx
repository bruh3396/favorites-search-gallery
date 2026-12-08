import { ThumbnailPreview, ThumbnailPreviewClass } from "@/core/features/query_expansion/thumbnail_preview";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { Signal } from "@/core/utils/reactive/signal";
import THUMBNAIL_PREVIEW_CSS from "@/core/features/query_expansion/thumbnail_preview.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

function setup(docs: readonly string[]): { element: HTMLElement; previewedDocs: Signal<readonly string[]> } {
  const previewedDocs = new Signal<readonly string[]>(docs);
  const { result: element } = render(document, () => (
    <ThumbnailPreview<string> previewedDocs={previewedDocs} resolveThumbnailUrl={doc => `https://example.test/${doc}.jpg`} />
  ));
  return { element, previewedDocs };
}

function readShownThumbnailUrls(element: HTMLElement): string[] {
  return [...element.querySelectorAll("img")].filter(image => !image.hidden).map(image => image.getAttribute("src")!);
}

describe("ThumbnailPreview", () => {
  test("shows the first six previewed docs", () => {
    const { element } = setup(["a", "b", "c", "d", "e", "f", "g"]);

    expect(readShownThumbnailUrls(element)).toEqual(["a", "b", "c", "d", "e", "f"].map(doc => `https://example.test/${doc}.jpg`));
  });

  test("keeps six slots when fewer docs are previewed", () => {
    const { element } = setup(["a", "b"]);

    expect([element.querySelectorAll("img").length, readShownThumbnailUrls(element).length]).toEqual([6, 2]);
  });

  test("follows the previewed docs", () => {
    const { element, previewedDocs } = setup(["a"]);

    previewedDocs.value = ["b", "c"];
    expect(readShownThumbnailUrls(element)).toEqual(["https://example.test/b.jpg", "https://example.test/c.jpg"]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(ThumbnailPreviewClass, THUMBNAIL_PREVIEW_CSS);
  });
});
