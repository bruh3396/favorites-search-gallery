import { Readable, Signal } from "@/core/utils/reactive/signal";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { MatchedView } from "@/core/ui/components/shared/matched_view/matched_view";
import { onCleanup } from "@/core/utils/reactive/scope";

type Shape = { readonly kind: "circle"; readonly radius: number } | { readonly kind: "square"; readonly side: number };

interface Setup {
  element: HTMLElement;
  shape: Signal<Shape>;
  renderedKinds: Shape["kind"][];
  disposedKinds: Shape["kind"][];
  circles: Readable<Extract<Shape, { kind: "circle" }>>[];
}

function setup(): Setup {
  const shape = new Signal<Shape>({ kind: "circle", radius: 1 });
  const renderedKinds: Shape["kind"][] = [];
  const disposedKinds: Shape["kind"][] = [];
  const circles: Setup["circles"] = [];
  const { result: element } = render(document, () => (
    <MatchedView<Shape, "kind">
      value={shape}
      tag="kind"
      renderByTag={{
        circle: circle => {
          renderedKinds.push("circle");
          circles.push(circle);
          onCleanup(() => disposedKinds.push("circle"));
          return <p>{`radius ${circle.peek().radius}`}</p>;
        },
        square: square => {
          renderedKinds.push("square");
          onCleanup(() => disposedKinds.push("square"));
          return <p>{`side ${square.peek().side}`}</p>;
        }
      }}
    />
  ));
  return { element, shape, renderedKinds, disposedKinds, circles };
}

describe("MatchedView", () => {
  test("shows the view of the value's tag", () => {
    expect(setup().element.textContent).toBe("radius 1");
  });

  test("swaps views when the tag changes, disposing the one it replaces", () => {
    const { element, shape, disposedKinds } = setup();

    shape.value = { kind: "square", side: 2 };
    expect([element.textContent, disposedKinds]).toEqual(["side 2", ["circle"]]);
  });

  test("keeps the view while the tag stays, following the value", () => {
    const { shape, renderedKinds, circles } = setup();

    shape.value = { kind: "circle", radius: 3 };
    expect([renderedKinds, circles[0].value]).toEqual([["circle"], { kind: "circle", radius: 3 }]);
  });

  test("holds a view's last matching value once the tag moves on", () => {
    const { shape, circles } = setup();

    shape.value = { kind: "square", side: 2 };
    expect(circles[0].value).toEqual({ kind: "circle", radius: 1 });
  });
});
