import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { Signal } from "@/core/utils/reactive/signal";
import { SwitchedView } from "@/core/ui/components/switched_view/switched_view";
import { onCleanup } from "@/core/utils/reactive/scope";

type ViewId = "first" | "second";

interface Setup {
  element: HTMLElement;
  value: Signal<ViewId>;
  renderedViewIds: ViewId[];
  disposedViewIds: ViewId[];
  dispose: () => void;
}

function setup(): Setup {
  const value = new Signal<ViewId>("first");
  const renderedViewIds: ViewId[] = [];
  const disposedViewIds: ViewId[] = [];
  const createRenderer = (viewId: ViewId) => (): HTMLElement => {
    renderedViewIds.push(viewId);
    onCleanup(() => disposedViewIds.push(viewId));
    return <p>{viewId}</p>;
  };
  const { result: element, dispose } = render(document, () => (
    <SwitchedView<ViewId> value={value} renderById={{ first: createRenderer("first"), second: createRenderer("second") }} />
  ));
  return { element, value, renderedViewIds, disposedViewIds, dispose };
}

describe("SwitchedView", () => {
  test("shows the view of the chosen id", () => {
    expect(setup().element.textContent).toBe("first");
  });

  test("swaps in the newly chosen view, disposing the one it replaces", () => {
    const { element, value, disposedViewIds } = setup();

    value.value = "second";
    expect([element.textContent, disposedViewIds]).toEqual(["second", ["first"]]);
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
