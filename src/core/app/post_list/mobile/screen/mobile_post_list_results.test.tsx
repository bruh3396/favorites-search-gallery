import { MobilePostListResults, MobilePostListResultsClass } from "@/core/app/post_list/mobile/screen/mobile_post_list_results";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_POST_LIST_RESULTS_CSS from "@/core/app/post_list/mobile/screen/mobile_post_list_results.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  root: HTMLElement;
  startStatus: Signal<"loading" | "start">;
  endStatus: Signal<"loading" | "end" | "empty">;
  createGrid: (scrollContainer: HTMLElement) => Node;
}

function setup(): Setup {
  const startStatus = new Signal<"loading" | "start">("start");
  const endStatus = new Signal<"loading" | "end" | "empty">("loading");
  const createGrid = vi.fn((): Node => <div role="grid" />);
  const { result: root } = render(document, () => (
    <MobilePostListResults startStatus={startStatus} endStatus={endStatus} createGrid={createGrid} />
  ));
  return { root, startStatus, endStatus, createGrid };
}

function readShownTexts(root: HTMLElement): string[] {
  return [...root.querySelectorAll("p")].filter(paragraph => !paragraph.hidden).map(paragraph => paragraph.textContent!);
}

describe("MobilePostListResults", () => {
  test("builds the grid inside itself, as its scroll container", () => {
    const { root, createGrid } = setup();

    expect(createGrid).toHaveBeenCalledExactlyOnceWith(root);
    expect(root.querySelector("[role='grid']")).not.toBeNull();
  });

  test("shows loading below the grid until the end, then End of results", () => {
    const { root, endStatus } = setup();
    const textsWhileLoading = readShownTexts(root);

    endStatus.value = "end";
    expect([textsWhileLoading, readShownTexts(root)]).toEqual([["Loading…"], ["End of results"]]);
  });

  test("shows loading above the grid while earlier pages remain", () => {
    const { root, startStatus, endStatus } = setup();

    endStatus.value = "end";
    startStatus.value = "loading";
    expect(readShownTexts(root)).toEqual(["Loading…", "End of results"]);
  });

  test("shows only No results when empty", () => {
    const { root, endStatus } = setup();

    endStatus.value = "empty";
    expect(readShownTexts(root)).toEqual(["No results"]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(MobilePostListResultsClass, MOBILE_POST_LIST_RESULTS_CSS);
  });
});
