import { describe, expect, test } from "vitest";
import { SettingPreference } from "@/core/ui/settings/setting_preference";
import { Signal } from "@/core/utils/reactive/signal";
import { formatSettingSummary } from "@/core/ui/settings/setting_summary_formatter";

function createSettingPreference<T>(initial: T): SettingPreference<T> {
  const signal = new Signal(initial);
  return {
    get value(): T {
      return signal.value;
    },
    peek: (): T => signal.peek(),
    set(value: T): void {
      signal.value = value;
    }
  };
}

const LAYOUT_LABELS = { row: "Row", grid: "Grid" };

describe("formatSettingSummary", () => {
  test("names a switch's state", () => {
    expect([true, false].map(isOn => formatSettingSummary({
      kind: "switch", label: "Infinite Scroll", settingPreference: createSettingPreference(isOn)
    }))).toEqual(["Infinite Scroll: On", "Infinite Scroll: Off"]);
  });

  test("names a choice by its label", () => {
    expect(formatSettingSummary({
      kind: "choice", label: "Layout", control: "segmented",
      settingPreference: createSettingPreference("grid"), members: ["row", "grid"], labels: LAYOUT_LABELS
    })).toBe("Layout: Grid");
  });

  test("lists the chosen labels of a multiple choice", () => {
    expect([["row", "grid"], []].map(chosenMembers => formatSettingSummary({
      kind: "choices", label: "Layouts", settingPreference: createSettingPreference(chosenMembers), members: ["row", "grid"], labels: LAYOUT_LABELS
    }))).toEqual(["Layouts: Row, Grid", "Layouts: None"]);
  });

  test("shows a number's value", () => {
    expect(formatSettingSummary({
      kind: "number", label: "Page Size", settingPreference: createSettingPreference(125), min: 25, max: 500, step: 25,
      scheduler: { schedule: (): (() => void) => () => undefined }
    })).toBe("Page Size: 125");
  });

  test("shows a slider's value", () => {
    expect(formatSettingSummary({
      kind: "slider", label: "Tile Size", settingPreference: createSettingPreference(6), min: 2, max: 12, step: 1
    })).toBe("Tile Size: 6");
  });
});
