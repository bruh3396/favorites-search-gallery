import { MobileProgressLine, MobileProgressLineClass } from "@/core/ui/components/mobile/mobile_progress_line/mobile_progress_line";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_PROGRESS_LINE_CSS from "@/core/ui/components/mobile/mobile_progress_line/mobile_progress_line.css?inline";
import { Progress } from "@/core/ui/components/shared/progress/progress";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

function setup(initialProgress: Progress): { element: HTMLElement; progress: Signal<Progress>; dispose: () => void } {
  const progress = new Signal<Progress>(initialProgress);
  const { result: element, dispose } = render(document, () => <MobileProgressLine label="Loading" progress={progress} />);
  return { element, progress, dispose };
}

describe("MobileProgressLine", () => {
  test("reports a known fraction as a percentage", () => {
    const { element } = setup(0.25);

    expect([element.getAttribute("aria-valuenow"), element.style.getPropertyValue("--fsg-MobileProgressLine-fraction")]).toEqual(["25", "0.25"]);
  });

  test("clamps a fraction outside 0 to 1", () => {
    const { element, progress } = setup(1.5);

    expect(element.getAttribute("aria-valuenow")).toBe("100");
    progress.value = -1;
    expect(element.getAttribute("aria-valuenow")).toBe("0");
  });

  test("reports no value while the fraction is unknown", () => {
    const { element } = setup("indeterminate");

    expect([element.hidden, element.hasAttribute("aria-valuenow")]).toEqual([false, false]);
  });

  test("hides while idle and follows the progress", () => {
    const { element, progress } = setup("idle");

    expect(element.hidden).toBe(true);
    progress.value = 0.5;
    expect([element.hidden, element.getAttribute("aria-valuenow")]).toEqual([false, "50"]);
  });

  test("names what is progressing", () => {
    expect(setup("idle").element.getAttribute("aria-label")).toBe("Loading");
  });

  test("stops following the progress once disposed", () => {
    const { element, progress, dispose } = setup(0.5);

    dispose();
    progress.value = 1;
    expect(element.getAttribute("aria-valuenow")).toBe("50");
  });

  test("styles every class it sets", () => {
    expectClassesStyled(MobileProgressLineClass, MOBILE_PROGRESS_LINE_CSS);
  });
});
