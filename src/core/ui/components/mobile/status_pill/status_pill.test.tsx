import { StatusPill, StatusPillClass } from "@/core/ui/components/mobile/status_pill/status_pill";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import STATUS_PILL_CSS from "@/core/ui/components/mobile/status_pill/status_pill.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("StatusPill", () => {
  test("announces its text, hiding while there is none", () => {
    const text = new Signal("Loading");
    const { result: statusPill } = render(document, () => <StatusPill text={text} />);
    const shown = [statusPill.hidden, statusPill.querySelector("[role='status']")!.textContent];

    text.value = "";
    expect([shown, statusPill.hidden]).toEqual([[false, "Loading"], true]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(StatusPillClass, STATUS_PILL_CSS);
  });
});
