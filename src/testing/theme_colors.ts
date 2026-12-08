import { ThemeColors } from "@/core/boundary/theme/theme_colors";

export function createThemeColors(partialThemeColors: Partial<ThemeColors> = {}): ThemeColors {
  return {
    surface: "#ffffff",
    sunken: "#eeeeee",
    text: "#111111",
    muted: "#666666",
    accent: "#0055cc",
    onAccent: "#ffffff",
    ...partialThemeColors
  };
}
