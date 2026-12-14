import { KeyBindingListNote, KeyBindingListNoteClass } from "@/core/ui/components/desktop/key_binding_list/key_binding_list_note";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import KEY_BINDING_LIST_NOTE_CSS from "@/core/ui/components/desktop/key_binding_list/key_binding_list_note.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("KeyBindingListNote", () => {
  test("shows its message", () => {
    expect(render(document, () => <KeyBindingListNote message="Hold Shift to cycle backward" />).result.textContent).toBe("Hold Shift to cycle backward");
  });

  test("styles every class it sets", () => {
    expectClassesStyled(KeyBindingListNoteClass, KEY_BINDING_LIST_NOTE_CSS);
  });
});
