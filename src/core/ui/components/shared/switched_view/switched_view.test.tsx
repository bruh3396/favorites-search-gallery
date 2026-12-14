import { SwitchedView, SwitchedViewClass } from "@/core/ui/components/shared/switched_view/switched_view";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import SWITCHED_VIEW_CSS from "@/core/ui/components/shared/switched_view/switched_view.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";
import { onCleanup } from "@/core/utils/reactive/scope";

type ViewId = "first" | "second";

interface Setup {
  element: HTMLElement;
  value: Signal<ViewId | null>;
  renderedViewIds: ViewId[];
  disposedViewIds: ViewId[];
  dispose: () => void;
}

function setup(initial: ViewId | null = "first"): Setup {
  const value = new Signal<ViewId | null>(initial);
  const renderedViewIds: ViewId[] = [];
  const disposedViewIds: ViewId[] = [];
  const renderView = (viewId: ViewId): HTMLElement => {
    renderedViewIds.push(viewId);
    onCleanup(() => disposedViewIds.push(viewId));
    return <p>{viewId}</p>;
  };
  const { result: element, dispose } = render(document, () => <SwitchedView<ViewId> value={value} render={renderView} />);
  return { element, value, renderedViewIds, disposedViewIds, dispose };
}

describe("SwitchedView", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(SwitchedViewClass, SWITCHED_VIEW_CSS);
  });

  test("shows the view of the chosen value", () => {
    expect(setup().element.textContent).toBe("first");
  });

  test("shows nothing while no value is chosen", () => {
    const { element, renderedViewIds } = setup(null);

    expect([element.textContent, renderedViewIds]).toEqual(["", []]);
  });

  test("swaps in the newly chosen view, disposing the one it replaces", () => {
    const { element, value, disposedViewIds } = setup();

    value.value = "second";
    expect([element.textContent, disposedViewIds]).toEqual(["second", ["first"]]);
  });

  test("removes and disposes the shown view once no value is chosen", () => {
    const { element, value, disposedViewIds } = setup();

    value.value = null;
    expect([element.textContent, disposedViewIds]).toEqual(["", ["first"]]);
  });

  test("disposes the shown view once disposed", () => {
    const { dispose, disposedViewIds } = setup();

    dispose();
    expect(disposedViewIds).toEqual(["first"]);
  });

  test("renders each view once per choice", () => {
    const { value, renderedViewIds } = setup();

    value.value = "second";
    value.value = "second";
    expect(renderedViewIds).toEqual(["first", "second"]);
  });
});
