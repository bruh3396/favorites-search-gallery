import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { PostListApp } from "@/core/app/post_list/post_list_app";

describe("PostListApp", () => {
  test("places the grid, then the overlay, then the lightbox view", () => {
    const grid = document.createElement("div");
    const overlay = document.createElement("div");
    const lightboxView = document.createElement("dialog");
    const { result: elements } = render(document, () => h(PostListApp, { grid, lightboxView, overlay }));

    expect(elements).toEqual([grid, overlay, lightboxView]);
  });
});
