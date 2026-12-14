import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { Signal } from "@/core/utils/reactive/signal";
import { ToggledView } from "@/core/ui/components/shared/toggled_view/toggled_view";
import { onCleanup } from "@/core/utils/reactive/scope";

interface Setup {
  element: HTMLElement;
  when: Signal<boolean>;
  renderCount: () => number;
  disposeCount: () => number;
  dispose: () => void;
}

function setup(initial: boolean): Setup {
  const when = new Signal(initial);
  let renderCount = 0;
  let disposeCount = 0;
  const renderView = (): HTMLElement => {
    renderCount += 1;
    onCleanup(() => {
      disposeCount += 1;
    });
    return <p>view</p>;
  };
  const { result: element, dispose } = render(document, () => <ToggledView when={when} render={renderView} />);
  return { element, when, renderCount: () => renderCount, disposeCount: () => disposeCount, dispose };
}

describe("ToggledView", () => {
  test("shows the view while toggled on", () => {
    expect(setup(true).element.textContent).toBe("view");
  });

  test("builds nothing while toggled off", () => {
    const { element, renderCount } = setup(false);

    expect([element.textContent, renderCount()]).toEqual(["", 0]);
  });

  test("removes and disposes the view once toggled off", () => {
    const { element, when, disposeCount } = setup(true);

    when.value = false;
    expect([element.textContent, disposeCount()]).toEqual(["", 1]);
  });

  test("keeps the view built while it stays toggled on", () => {
    const { when, renderCount } = setup(true);

    when.value = true;
    expect(renderCount()).toBe(1);
  });

  test("disposes the view once disposed", () => {
    const { dispose, disposeCount } = setup(true);

    dispose();
    expect(disposeCount()).toBe(1);
  });
});
