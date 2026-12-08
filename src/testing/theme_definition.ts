import { ThemeDefinition } from "@/core/boundary/theme/theme_definition";
import { createThemeColors } from "@/testing/theme_colors";

export function createThemeDefinition(partialThemeDefinition: Partial<ThemeDefinition> = {}): ThemeDefinition {
  return {
    lightColors: createThemeColors(),
    darkColors: createThemeColors({ surface: "#111111", sunken: "#000000", text: "#eeeeee", muted: "#999999", accent: "#66aaff", onAccent: "#000000" }),
    ...partialThemeDefinition
  };
}
