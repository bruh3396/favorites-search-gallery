import { describe, test } from "vitest";
import POPOVER_CSS from "@/core/ui/components/shared/popover/popover.css?inline";
import { PopoverClass } from "@/core/ui/components/shared/popover/popover";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("PopoverClass", () => {
  test("styles every class it lists", () => {
    expectClassesStyled(PopoverClass, POPOVER_CSS);
  });
});
