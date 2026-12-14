import { ColorScheme } from "@/core/boundary/environment/color_scheme";
import { Icon } from "@/core/ui/components/shared/icon/icon";

export const COLOR_SCHEME_DEFINITIONS: Readonly<Record<ColorScheme, { readonly label: string; readonly icon: Icon }>> = {
  light: { label: "Light", icon: "sun" },
  dark: { label: "Dark", icon: "moon" }
};
