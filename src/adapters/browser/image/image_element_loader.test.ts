import { describe, expect, onTestFinished, test, vi } from "vitest";
import { loadImageElement } from "@/adapters/browser/image/image_element_loader";

function stubImageLoads(outcome: "load" | "error" | "pending"): { urls: string[] } {
  const urls: string[] = [];
  const setSource = vi.spyOn(HTMLImageElement.prototype, "src", "set").mockImplementation(function settleImage(this: HTMLImageElement, url: string) {
    urls.push(url);

    if (outcome !== "pending") {
      this.dispatchEvent(new Event(outcome));
    }
  });

  onTestFinished(() => setSource.mockRestore());
  return { urls };
}

describe("loadImageElement", () => {
  test("resolves with the image once it loads", async() => {
    const { urls } = stubImageLoads("load");
    const image = await loadImageElement("https://wimg/a.png");

    expect(image).toBeInstanceOf(HTMLImageElement);
    expect(urls).toEqual(["https://wimg/a.png"]);
  });

  test("rejects an image that fails to load", async() => {
    stubImageLoads("error");

    await expect(loadImageElement("https://wimg/a.png", new AbortController().signal)).rejects.toThrow("Could not load image: https://wimg/a.png");
  });

  test("rejects and stops loading when aborted", async() => {
    stubImageLoads("pending");
    const controller = new AbortController();
    const loading = loadImageElement("https://wimg/a.png", controller.signal);

    controller.abort();
    await expect(loading).rejects.toThrow("Image load aborted");
  });

  test("never starts an image already aborted", async() => {
    const { urls } = stubImageLoads("load");
    const controller = new AbortController();

    controller.abort();
    await expect(loadImageElement("https://wimg/a.png", controller.signal)).rejects.toThrow("Image load aborted");
    expect(urls).toEqual([]);
  });
});
