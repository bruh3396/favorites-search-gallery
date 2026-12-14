import { ProgressArc, ProgressArcClass } from "@/core/ui/components/desktop/progress_arc/progress_arc";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import PROGRESS_ARC_CSS from "@/core/ui/components/desktop/progress_arc/progress_arc.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("ProgressArc", () => {
  test("announces itself as a progress bar with its label, hiding its drawing", () => {
    const { result: element } = render(document, () => <ProgressArc label="Loading more posts" />);

    expect([element.getAttribute("role"), element.getAttribute("aria-label"), element.querySelector("svg")!.getAttribute("aria-hidden")])
      .toEqual(["progressbar", "Loading more posts", "true"]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(ProgressArcClass, PROGRESS_ARC_CSS);
  });
});
