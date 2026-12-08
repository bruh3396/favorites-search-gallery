import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { TermGroupCell } from "@/core/app/favorites/search_panel/term_group_cell";

describe("TermGroupCell", () => {
  test("shows its tile captioned with the term and its count", () => {
    const tile = document.createElement("div");
    const { result: element } = render(document, () => <TermGroupCell term="red_hair" count={42} tile={tile} />);

    expect([element.contains(tile), element.textContent]).toEqual([true, "red_hair42"]);
  });

  test("marks a group of one post as single", () => {
    const readSingle = (count: number): boolean => render(document, () => (
      <TermGroupCell term="red_hair" count={count} tile={document.createElement("div")} />
    )).result.hasAttribute("data-single");

    expect([readSingle(1), readSingle(2)]).toEqual([true, false]);
  });
});
