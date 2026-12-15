import { SettingsList, SettingsListProps } from "@/core/app/favorites/mobile/settings/settings_list";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { createStoredValue } from "@/testing/stored_value";

type Setting = "hints" | "size";

interface Setup {
  settings: HTMLElement;
  settingsListProps: SettingsListProps<Setting>;
  hints: StoredValue<boolean>;
  size: StoredValue<string>;
}

function setup(): Setup {
  const hints = createStoredValue(false);
  const size = createStoredValue("small");
  const settingsListProps: SettingsListProps<Setting> = {
    settingsLayout: [{ title: "General", settingIds: ["hints"] }, { title: "Tiles", settingIds: ["size"] }],
    settingDescriptors: {
      hints: { kind: "switch", label: "Hints", settingPreference: hints },
      size: { kind: "choice", label: "Size", settingPreference: size, members: ["small", "large"], labels: { small: "Small", large: "Large" } }
    },
    openChoicePicker: vi.fn()
  };
  const { result: settings } = render(document, () => <SettingsList<Setting> {...settingsListProps} />);
  return { settings, settingsListProps, hints, size };
}

describe("SettingsList", () => {
  test("draws each section in layout order, a choice showing its current value", () => {
    const { settings } = setup();

    expect([...settings.querySelectorAll("section")].map(section => [section.ariaLabelledByElements?.[0].textContent, section.textContent]))
      .toEqual([["General", "GeneralHints"], ["Tiles", "TilesSizeSmall"]]);
  });

  test("flips a switch setting's preference from its switch, which follows it", () => {
    const { settings, hints } = setup();
    const hintsSwitch = settings.querySelector<HTMLElement>("[role='switch']")!;

    hintsSwitch.click();
    expect([hints.peek(), hintsSwitch.getAttribute("aria-label"), hintsSwitch.getAttribute("aria-checked")]).toEqual([true, "Hints", "true"]);
  });

  test("asks to open a choice's picker from its row, and follows its value", () => {
    const { settings, settingsListProps, size } = setup();
    const { openChoicePicker, settingDescriptors } = settingsListProps;
    const sizeRow = [...settings.querySelectorAll("button")].find(button => button.textContent!.startsWith("Size"))!;

    sizeRow.click();
    size.set("large");
    expect([vi.mocked(openChoicePicker).mock.calls, sizeRow.textContent]).toEqual([[[settingDescriptors.size]], "SizeLarge"]);
  });
});
