import { KeyHintList, KeyHintListClass } from "@/core/ui/components/desktop/key_hint_list/key_hint_list";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import KEY_HINT_LIST_CSS from "@/core/ui/components/desktop/key_hint_list/key_hint_list.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("KeyHintList", () => {
  test("pairs each key with what it does", () => {
    const { result: keyHintList } = render(document, () => (
      <KeyHintList hints={[{ key: "Tab", label: "Accept" }, { key: "Shift+Tab", label: "Accept as Wildcard" }]} />
    ));
    const keyCapLabels = [...keyHintList.querySelectorAll("kbd")].map(keyCap => keyCap.textContent);

    expect([keyCapLabels, keyHintList.textContent]).toEqual([["Tab", "Shift+Tab"], "TabAcceptShift+TabAccept as Wildcard"]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(KeyHintListClass, KEY_HINT_LIST_CSS);
  });
});
