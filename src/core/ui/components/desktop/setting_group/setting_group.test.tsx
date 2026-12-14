import { SettingGroup, SettingGroupClass } from "@/core/ui/components/desktop/setting_group/setting_group";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import SETTING_GROUP_CSS from "@/core/ui/components/desktop/setting_group/setting_group.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("SettingGroup", () => {
  test("shows the rows it is given", () => {
    const row = document.createElement("div");
    const { result: element } = render(document, () => <SettingGroup>{row}</SettingGroup>);

    expect(element.contains(row)).toBe(true);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(SettingGroupClass, SETTING_GROUP_CSS);
  });
});
